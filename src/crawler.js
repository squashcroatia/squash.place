// Self-reported clients only. Never use for authentication or to change responses.
const agents=["OAI-SearchBot","GPTBot","ChatGPT-User","ClaudeBot","Claude-SearchBot","Claude-User","PerplexityBot","Perplexity-User","Google-CloudVertexBot"];
function publicPage(request,path,response) {
  if(request.method!=="GET" || response.status!==200 ||
     !response.headers.get("content-type")?.startsWith("text/html") ||
     !/^\/(?:[a-z0-9-]+\/)*$/.test(path) || /^\/(?:lige\/zavrtnica|admin|pretraga|igraci)\//.test(path)) return;
  return true;
}

export function crawlerVisit(request,path,response) {
  if(!publicPage(request,path,response)) return;
  const tokens=request.headers.get("user-agent")?.toLowerCase().split(/[^a-z0-9-]+/);
  const agent=agents.find(a=>tokens?.includes(a.toLowerCase()));
  if(agent) return {event:"ai_crawler",agent,path};
}

const channels=new Map([
  ["google.com","Google"],["google.hr","Google"],["bing.com","Bing"],
  ["chatgpt.com","ChatGPT"],["chat.openai.com","ChatGPT"],["perplexity.ai","Perplexity"],
  ["claude.ai","Claude"],["gemini.google.com","Gemini"],["copilot.microsoft.com","Copilot"],
  ["skvosh.in","Skvosh"],["squasher.hr","SQUASHer"],["europeansquash.com","ESF"],
  ["openresa.com","OpenResa"],["benefitsystems.hr","MultiSport"],["psasquashtour.com","PSA"]
]);

// Keep only the allowlisted channel and destination. Never log the referring URL or search terms.
export function referralVisit(request,path,response) {
  if(!publicPage(request,path,response) || !request.headers.has("referer")) return;
  if(/bot|crawler|spider/i.test(request.headers.get("user-agent") || "")) return;
  try {
    const source=new URL(request.headers.get("referer"));
    const channel=channels.get(source.hostname.replace(/^www\./,""));
    if(channel && source.protocol==="https:") return {event:"portal_referral",channel,path};
  }catch{ /* Ignore invalid referrers. */ }
}
