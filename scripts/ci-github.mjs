import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";
const {GITHUB_TOKEN,GITHUB_REPOSITORY,GITHUB_SHA,GITHUB_REF}=process.env;
assert.equal(GITHUB_REPOSITORY,"squashcroatia/squash.place");
assert.equal(GITHUB_REF,"refs/heads/main");
async function github(path){
  const res=await fetch("https://api.github.com/repos/"+GITHUB_REPOSITORY+path,{
    headers:{Authorization:"Bearer "+GITHUB_TOKEN,"Cache-Control":"no-cache"},
    redirect:"error",signal:AbortSignal.timeout(20000)
  });
  assert.equal(res.status,200,path);
  return res.json();
}
async function current(){
  const ref=await github("/git/ref/heads/main");
  assert.equal(ref.object.sha,GITHUB_SHA,"Noviji commit na mainu. Zaustavljam staro izdanje.");
}
await current();
if(process.argv[2]==="staging"){
  for(let n=0;;n++){
    const data=await github("/commits/"+GITHUB_SHA+"/check-runs");
    const build=data.check_runs.find(c=>c.app?.id===85455 && c.name==="Workers Builds: squash-place" && c.head_sha===GITHUB_SHA);
    if(build?.status==="completed"){
      assert.equal(build.conclusion,"success",build.details_url);
      console.log(build.details_url);
      break;
    }
    assert.ok(n<60,"Isteklo vrijeme čekanja na Cloudflare.");
    await wait(10000);
  }
  await current();
}
