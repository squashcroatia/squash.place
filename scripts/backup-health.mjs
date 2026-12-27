import {pathToFileURL} from "node:url";

const sources=["liga","portal"];
const windowMs=36*60*60*1000;
export async function missingBackups(get,now=Date.now()){
  const pending=new Set(sources);
  // Workflow creation precedes the readback. Allow time for queuing and export.
  const since=new Date(now-windowMs-12*3600000).toISOString();
  const query=new URLSearchParams({branch:"main",created:">="+since,per_page:"100"});
  const {workflow_runs:runs}=await get("workflows/backup.yml/runs?"+query);
  for(const run of runs){
    if(run.head_branch!=="main"||!["schedule","workflow_dispatch"].includes(run.event))continue;
    if(!Number.isSafeInteger(run.id))continue;
    const {jobs}=await get("runs/"+run.id+"/jobs?filter=latest&per_page=100");
    for(const job of jobs){
      const age=now-Date.parse(job.completed_at);
      if(!(age>=0&&age<=windowMs)||job.conclusion!=="success")continue;
      if(!job.steps?.some(step=>step.name==="Export, verify, encrypt and read back"&&step.conclusion==="success"))continue;
      for(const source of pending)if(job.name==="archive ("+source+")")pending.delete(source);
    }
    if(!pending.size)break;
  }
  return [...pending];
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const missing=await missingBackups(async path=>{
    const res=await fetch("https://api.github.com/repos/squashcroatia/squash.place/actions/"+path,{
      headers:{Authorization:"Bearer "+process.env.GH_TOKEN,Accept:"application/vnd.github+json"},
      redirect:"error",signal:AbortSignal.timeout(15000)
    });
    if(!res.ok)throw Error("Actions API status "+res.status);
    return res.json();
  });
  if(missing.length){
    console.error("::error::No verified backup within 36 hours for "+missing.join(", "));
    process.exitCode=1;
  }else console.log("Both sources have a recent successful export and R2 readback.");
}
