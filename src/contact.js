const recipient = "contact@squash.place";
export function contactKey(env) {
  return env.CONTACT_EMAIL?.send && env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY || "";
}

export async function submitContact(request, env, verify = fetch) {
  const result = status => Response.json({ok:status===200}, {
    status, headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex"}
  });
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) return result(403);
  if (!contactKey(env)) return result(503);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return result(415);
  if (!request.body || Number(request.headers.get("Content-Length")) > 32768) return result(413);
  let data;
  try {
    let size = 0, raw = "";
    const decoder = new TextDecoder();
    for await (const chunk of request.body) {
      size += chunk.length;
      if (size > 32768) return result(413);
      raw += decoder.decode(chunk,{stream:true});
    }
    data = JSON.parse(raw + decoder.decode());
  } catch { return result(400); }
  const read = key => typeof data?.[key] === "string" ? data[key].trim() : "";
  const name = read("name"), email = read("email"), subject = read("subject");
  const message = read("message"), token = read("cf-turnstile-response");
  if (!name || name.length>100 || !subject || subject.length>150 ||
      /[\x00-\x1f\x7f]/.test(name+subject) || !message || message.length>5000 ||
      !token || token.length>2048 || email.length>254 ||
      !/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(email)) return result(400);
  try {
    const response = await verify("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method:"POST", body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token}),
      signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) return result(503);
    const check = await response.json();
    if (!check.success || check.hostname!==url.hostname || check.action!=="contact") return result(403);
    const sent = await env.CONTACT_EMAIL.send({
      from:"portal@squash.place", to:recipient, replyTo:email,
      subject:"[Squash.place] "+subject, text:name+" <"+email+">\n\n"+message
    });
    return result(sent?.messageId ? 200 : 502);
  } catch { return result(502); }
}
