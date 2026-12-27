import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {plan,verify,pack} from "./backup.mjs";
import {missingBackups} from "./backup-health.mjs";
const date=s=>new Date(s+"T02:00:00Z");
test("Monthly restore drills follow Zagreb time including summer",()=>{
  for(const utc of ["2026-12-31T23:00:00Z","2027-06-30T22:00:00Z"]){
    const start=new Date(utc);
    assert.equal(plan(start).drill,true);
    assert.equal(plan(start).full,true);
    assert.equal(plan(new Date(+start-1)).drill,false);
  }
  assert.equal(plan(date("2027-02-08")).drill,false);
});
test("Freshness requires a successful R2 readback for each source",async()=>{
  const now=+date("2027-02-01");
  const job=(source,hours)=>({name:"archive ("+source+")",completed_at:new Date(now-hours*3600000).toISOString(),
    conclusion:"success",steps:[{name:"Export, verify, encrypt and read back",conclusion:"success"}]});
  const runs=[1,2].map(id=>({id,head_branch:"main",event:"schedule"}));
  const jobs=[[job("portal",1)],[job("liga",36)]];
  const get=async path=>path.startsWith("workflows/")?{workflow_runs:runs}:{jobs:jobs[path.includes("/1/")?0:1]};
  assert.deepEqual(await missingBackups(get,now),[]);
  jobs[1]=[job("liga",37),{...job("liga",1),conclusion:"failure"},{...job("liga",1),steps:[]}];
  assert.deepEqual(await missingBackups(get,now),["liga"]);
  runs[0].head_branch="dev";
  assert.deepEqual(await missingBackups(get,now),["liga","portal"]);
  await assert.rejects(missingBackups(async()=>{throw Error("unavailable")},now));
});
test("Zagreb retention tiers overlap safely",()=>{
  assert.deepEqual(plan(date("2027-02-01")).tiers,["daily","weekly","monthly"]);
  assert.equal(plan(date("2026-12-27")).full,false);
  assert.equal(plan(new Date("2026-12-31T23:30:00Z")).full,true);
  assert.equal(plan(date("2026-12-27"),true).full,true);
});
for(const kind of ["liga","portal"])test(kind+" archive roundtrip and corruption",t=>{
  const root=mkdtempSync(join(tmpdir(),"backup-test-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=join(root,"content"),archive=join(root,"copy.tar.gz");
  mkdirSync(dir);
  const put=(file,data)=>writeFileSync(join(dir,file),data);
  if(kind==="portal"){
    put("data.ndjson",[{_id:"a",_type:"article"},{_id:"i",_type:"sanity.imageAsset",size:3,url:"https://cdn.sanity.io/images/lcj9mo6y/production/test.png"}].map(doc=>JSON.stringify(doc)).join("\n"));
    mkdirSync(join(dir,"assets"));
    assert.throws(()=>pack(dir,archive,kind,true));
    put("assets/test.png","img");
  }else{
    put("roles.sql","-- roles");
    put("schema.sql",["players","matches","entries","months","admin_users","player_contacts"].map(n=>"CREATE TABLE public."+n+" (id int);").join("\n"));
    put("data.sql","-- missing results");
    assert.throws(()=>pack(dir,archive,kind,true));
    put("data.sql","COPY public.matches (id) FROM stdin;\n1\n\\.\n");
  }
  pack(dir,archive,kind,true);
  assert.equal(verify(dir).kind,kind);
  put(kind==="portal"?"assets/test.png":"data.sql","bad");
  assert.throws(()=>verify(dir));
});

import {verifyAsset,connection} from "./backup.mjs";
test("Reject a media transformation even if its length is unchanged",()=>{
  const item={size:3,sourceHash:"a9993e364706816aba3e25717850c26c9cd0d89d"};
  assert.equal(verifyAsset(item,Buffer.from("abc")),true);
  assert.equal(verifyAsset(item,Buffer.from("xyz")),false);
});
test("Use the production session pooler with escaped credentials and TLS",()=>{
  const url=connection("demo:/?#@%");
  assert.equal(decodeURIComponent(new URL(url).password),"demo:/?#@%");
  assert.equal(connection(url),url);
  assert.equal(new URL(url).searchParams.get("sslmode"),"require");
  const reader=url.replace("postgres.","squash_backup.");
  assert.equal(connection(reader),reader);
  assert.throws(()=>connection(reader.replace("squash_backup.","unknown.")));
  assert.throws(()=>connection(reader.replace("huicowbbxpwdsxdazvyl","different")));
  assert.throws(()=>connection(url.replace("aws-1","other")));
});
