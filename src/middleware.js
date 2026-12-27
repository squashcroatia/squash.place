import {crawlerVisit,referralVisit} from "./crawler.js";
import {topicFor,topics} from "./guides.js";
import { defineMiddleware } from "astro:middleware";
import { forPage, oldGuides, guideSlug } from "./sanity.js";
import { resolveDomain, leaguePath, adminPath, production, portalOrigin } from "./domains.js";
import { leagueOrigin as database } from "./league-config.js";

export const onRequest = defineMiddleware(async (context,next)=>{
  if (!import.meta.env.PORTAL_LIVE || context.isPrerendered) return next();
  if (/^\/igraci(?:\/|$)/i.test(context.url.pathname)) {
    return new Response("Stranica više nije dostupna.", {status:410,headers:{"X-Robots-Tag":"noindex","Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});
  }
  const {redirect,rewrite}=resolveDomain(context.url);
  if (redirect) return context.redirect(redirect,302);
  const path = rewrite ?? context.url.pathname;
  if (path === "/kontakt/") {
    const {env} = await import("cloudflare:workers");
    const {contactKey, submitContact} = await import("./contact.js");
    if (context.request.method === "POST") return submitContact(context.request, env);
    context.locals.contactKey = contactKey(env);
  }
  const slug = /^\/vijesti\/([^/]+)\/?$/.exec(path)?.[1];
  const topic=topicFor(slug);
  if (topic || path === "/squash/" || topics.some(t=>path==="/squash/"+t.slug+"/")) {
    return context.redirect("/za-pocetnike/",302);
  }
  if (oldGuides.has(slug) || slug===guideSlug || /^\/(oprema|trening)\/?$/.test(path)) {
    return context.redirect("/za-pocetnike/",301);
  }
  if (!path.endsWith("/") && !path.includes(".") && path.startsWith("/") && !path.startsWith("//")) {
    return context.redirect(path+"/"+context.url.search,308);
  }
  const headers = {
    ...(!production || context.url.origin!==portalOrigin || path===adminPath ? {"X-Robots-Tag":"noindex, nofollow, noarchive"} : {}),
    "Cache-Control":"no-store",
    "Referrer-Policy":"strict-origin-when-cross-origin",
    "X-Content-Type-Options":"nosniff",
  };
  if (path===adminPath) {
    // Prevent proxy injection of the Cloudflare Web Analytics beacon on admin pages.
    headers["Cache-Control"]="private, no-store, no-transform";
    headers["Referrer-Policy"]="no-referrer";
    headers["Content-Security-Policy"]="default-src 'self'; connect-src 'self' "+database+"; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'";
  }
  try {
    // Only the player detail renders news. Standings and results use Supabase alone.
    if (path==="/kontakt/" || (path===leaguePath && !context.url.searchParams.get("igrac"))) context.locals.portal={};
    else if (path!==adminPath) context.locals.portal=await forPage(path);
  } catch (error) {
    console.error("Sanity:", error.message);
    if (path===leaguePath) context.locals.portal={};
    else return new Response("Vijesti su privremeno nedostupne. Pokušaj ponovno za nekoliko trenutaka.", {
      status:503,headers:{...headers,"Retry-After":"15","Content-Type":"text/plain; charset=utf-8"},
    });
  }
  const response = await next(rewrite ? new URL(rewrite+context.url.search,context.url) : undefined);
  for (const [k,v] of Object.entries(headers)) response.headers.set(k,v);
  const visit=crawlerVisit(context.request,path,response) ?? referralVisit(context.request,path,response);
  if(visit) console.log(visit);
  return response;
});
