// Self-reported clients only. Never use for authentication or to change responses.
const agents=["OAI-SearchBot","GPTBot","ChatGPT-User","ClaudeBot","Claude-SearchBot","Claude-User","PerplexityBot","Perplexity-User","Google-CloudVertexBot"];
export function crawlerVisit(request,path,response) {
  if(request.method!=="GET" || response.status!==200 ||
     !response.headers.get("content-type")?.startsWith("text/html") ||
     !/^\/(?:[a-z0-9-]+\/)*$/.test(path) || /^\/(?:lige\/zavrtnica|admin|pretraga|igraci)\//.test(path)) return;
  const tokens=request.headers.get("user-agent")?.toLowerCase().split(/[^a-z0-9-]+/);
  const agent=agents.find(a=>tokens?.includes(a.toLowerCase()));
  if(agent) return {event:"ai_crawler",agent,path};
}
