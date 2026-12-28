import assert from "node:assert/strict";
import {readFileSync,appendFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {setTimeout as wait} from "node:timers/promises";

const {GITHUB_ACTIONS,GITHUB_REPOSITORY,GITHUB_SHA,GITHUB_REF,GITHUB_EVENT_NAME,
  GITHUB_STEP_SUMMARY,CLOUDFLARE_API_TOKEN,CLOUDFLARE_ACCOUNT_ID,ROLLBACK} = process.env;
const app=process.env.SPLIT_RELEASE_APP;
assert.ok(!app || app==="portal" || app==="liga");
const name=app==="liga"?"squash-liga":"squash-place-production";
if(app) {
  assert.equal(GITHUB_EVENT_NAME,"workflow_dispatch");
  assert.equal(CLOUDFLARE_ACCOUNT_ID,"8c9d0529867fc6468d87049f14912002");
}
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
assert.equal(GITHUB_ACTIONS,"true");
assert.equal(GITHUB_REPOSITORY,"squashcroatia/squash.place");
assert.equal(GITHUB_REF,"refs/heads/main");
assert.ok(["push","workflow_dispatch"].includes(GITHUB_EVENT_NAME));
assert.match(GITHUB_SHA,/^[a-f0-9]{40}$/);
assert.ok(CLOUDFLARE_API_TOKEN && CLOUDFLARE_ACCOUNT_ID,"Nedostaje Cloudflare ovlast.");
if (ROLLBACK) {
  assert.equal(GITHUB_EVENT_NAME,"workflow_dispatch");
  assert.match(ROLLBACK,uuid);
}
async function deployments(){
  const url="https://api.cloudflare.com/client/v4/accounts/"+CLOUDFLARE_ACCOUNT_ID+"/workers/scripts/"+name+"/deployments";
  const res=await fetch(url,{headers:{Authorization:"Bearer "+CLOUDFLARE_API_TOKEN},redirect:"error",signal:AbortSignal.timeout(20000)});
  assert.equal(res.status,200,"Ne mogu provjeriti produkcijski Worker.");
  const data=await res.json();
  assert.ok(data.success);
  return data.result.deployments;
}
function cli(args) {
  const output=execFileSync(".github/tools/node_modules/.bin/wrangler",args,{encoding:"utf8",env:{...process.env,NO_COLOR:"1"}});
  console.log(output);
  return output;
}
const history=await deployments();
const before=history[0];
assert.equal(before.versions.length,1);
assert.equal(before.versions[0].percentage,100);
const previous=before.versions[0].version_id;
assert.match(previous,uuid);
appendFileSync(GITHUB_STEP_SUMMARY,"Prethodna verzija: `"+previous+"`\n\n");
let id=ROLLBACK;
const cfg=["--config",app?"release/server/wrangler.json":ROLLBACK?"wrangler.production.jsonc":"production-dist/server/wrangler.json"];
const config=JSON.parse(readFileSync(cfg[1],"utf8"));
assert.equal(config.name,name);
if(app){
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.routes,[{pattern:app==="liga"?"liga.squash.place/*":"squash.place/*",zone_name:"squash.place"}]);
  if(app==="portal")assert.deepEqual(config.send_email,[{name:"CONTACT_EMAIL",destination_address:"contact@squash.place"}]);
}
async function ensureLeagueRoute(){
  const res=await fetch("https://liga.squash.place/",{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
  assert.equal(res.status,200);
  assert.equal(res.headers.get("x-squash-app"),"liga","Zasebna liga mora biti aktivna prije prijelaza portala.");
  assert.ok((await res.text()).includes("Prika\u017ei rezultate"),"Nedostaje prikaz rezultata lige.");
}
if(app==="portal"&&!ROLLBACK)await ensureLeagueRoute();
if (id) {
  assert.ok(history.some(d=>d.versions.some(v=>v.version_id===id && v.percentage===100)),"Verzija nije pronađena u povijesti punih objava.");
} else {
  const output=cli(["versions","upload",...cfg,"--message","main "+GITHUB_SHA,"--tag","main-"+GITHUB_SHA.slice(0,12)]);
  id=output.match(/Worker Version ID:\s*([a-f0-9-]+)/i)?.[1];
  assert.match(id,uuid);
}
if(app==="portal"&&!ROLLBACK)await ensureLeagueRoute();
assert.equal((await deployments())[0].id,before.id,"Produkcija se promijenila tijekom pripreme.");
if(id!==previous)cli(["versions","deploy",id+"@100%",...cfg,"--message",(ROLLBACK?"Rollback ":"Release ")+GITHUB_SHA,"--yes"]);
for(let i=0;;i++){
  const live=(await deployments())[0].versions;
  if(live.length===1 && live[0].version_id===id && live[0].percentage===100)break;
  assert.ok(i<10,"Cloudflare nije potvrdio aktivnu verziju.");
  await wait(3000);
}
appendFileSync(GITHUB_STEP_SUMMARY,"Aktivna verzija: `"+id+"` (100 %)\n");
