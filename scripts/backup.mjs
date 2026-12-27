import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {basename,join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

const sha = data=>createHash("sha256").update(data).digest("hex");
const env = key=>{assert.ok(process.env[key],"Missing "+key);return process.env[key]};
function run(cmd,args,options={}){
  try {return execFileSync(cmd,args,{maxBuffer:32*1024*1024,stdio:["ignore","pipe","pipe"],...options})}
  catch (err) {
    // Only fixed labels may be logged. CLI messages can include the connection URI.
    const msg=String(err.stderr||"");
    const reasons=[
      /password authentication failed|28P01/i, /tenant or user not found/i,
      /connection refused/i, /timeout|timed out/i, /no such host/i,
      /server version mismatch/i, /permission denied/i, /invalid port|invalid URL|invalid userinfo/i,
      /no space left/i, /not found|does not exist/i, /too many requests/i,
      /certificate|TLS handshake/i, /network is unreachable/i, /failed to pull/i,
      /connection reset|unexpected EOF/i, /circuit breaker/i, /unknown flag/i
    ];
    const reason=reasons.find(pattern=>pattern.test(msg))?.source||"unclassified";
    const step=cmd==="supabase"?basename(args[5]):cmd;
    throw Error(step+" failed: "+reason+" ("+(err.code||err.status)+")");
  }
}
export function plan(date=new Date(),force=false){
  const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Zagreb"}).format(date);
  const weekly=new Date(day).getUTCDay()===1, monthly=day.endsWith("-01");
  return {day,full:force||weekly||monthly,drill:monthly,tiers:["daily",...weekly?["weekly"]:[],...monthly?["monthly"]:[]]};
}
function list(dir){
  return readdirSync(dir,{recursive:true}).filter(p=>statSync(join(dir,p)).isFile()&&p!=="manifest.json")
    .map(p=>p.replaceAll("\\","/")).sort();
}
function manifest(dir){
  return Object.fromEntries(list(dir).map(p=>[p,sha(readFileSync(join(dir,p)))]));
}
function docs(dir){
  const rows=readFileSync(join(dir,"data.ndjson"),"utf8").trim().split("\n").map(line=>{try{return JSON.parse(line)}catch {throw Error("Invalid CMS export record")}});
  assert.ok(rows.some(d=>d._type==="article")&&rows.every(d=>d._id&&d._type&&!d.error),"Incomplete CMS export");
  assert.equal(new Set(rows.map(d=>d._id)).size,rows.length);
  return rows;
}
function assets(dir){
  return docs(dir).filter(d=>["sanity.imageAsset","sanity.fileAsset"].includes(d._type)).map(d=>{
    assert.ok(typeof d.url==="string" && d.url.startsWith("https://cdn.sanity.io/"),"Unexpected media URL");
    const url=new URL(d.url);
    assert.ok(url.origin==="https://cdn.sanity.io" && /^\/(images|files)\/lcj9mo6y\/production\/[\w.-]+$/.test(url.pathname));
    const file=url.pathname.split("/").pop();
    assert.ok(file!=="."&&file!=="..");
    return {url,path:join(dir,"assets",file),size:d.size,sourceHash:d.sha1hash};
  });
}
export function verifyAsset(item,data){
  if(data.length!==item.size)return false;
  return !item.sourceHash||createHash("sha1").update(data).digest("hex")===item.sourceHash;
}
function imageVariant(data){
  if(data.length<24)return false;
  if(data.toString('ascii',0,4)==='RIFF')return data.toString('ascii',8,12)==='WEBP' && data.readUInt32LE(4)+8===data.length;
  if(data.readUInt16BE(0)===0xffd8)return data.readUInt16BE(data.length-2)===0xffd9;
  return data.readUInt32BE(0)===0x89504e47 && data.toString('ascii',data.length-8,data.length-4)==='IEND';
}
export function verify(dir){
  const meta=JSON.parse(readFileSync(join(dir,"manifest.json")));
  if(JSON.stringify(manifest(dir))!==JSON.stringify(meta.files))throw Error("Archive checksum mismatch");
  if(meta.kind==="portal"){
    docs(dir);
    if(meta.full)for(const item of assets(dir)){
      const variant=join(dir,"cdn-variants",basename(item.path));
      if(existsSync(variant)){
        const data=readFileSync(variant);
        assert.ok(!existsSync(item.path) && imageVariant(data),"Invalid CDN variant");
      }else assert.ok(verifyAsset(item,readFileSync(item.path)),"Asset does not match Sanity metadata");
    }
  } else {
    assert.equal(meta.kind,"liga");
    for(const f of ["schema.sql","roles.sql","data.sql"])assert.ok(statSync(join(dir,f)).size>0);
    const schema=readFileSync(join(dir,"schema.sql"),"utf8").replaceAll('"',"");
    for(const table of ["months","matches","entries","players","admin_users","player_contacts"]){
      assert.ok(schema.includes("public."+table),"Missing table "+table);
    }
    assert.ok(/COPY (?:")?public"?\."?matches"? /i.test(readFileSync(join(dir,"data.sql"),"utf8")));
  }
  return meta;
}
export function pack(dir,archive,kind,full){
  writeFileSync(join(dir,"manifest.json"),JSON.stringify({kind,full,files:manifest(dir)}));
  verify(dir);
  run("tar",["-czf",archive,"-C",dir,"."]);
  const copy=mkdtempSync(join(tmpdir(),"squash-check-"));
  try{
    run("tar",["-xzf",archive,"-C",copy]);
    verify(copy);
  } finally {rmSync(copy,{recursive:true,force:true})}
}
async function sanity(dir,full){
  const res=await fetch("https://lcj9mo6y.api.sanity.io/v2025-02-19/data/export/production",{
    headers:{Authorization:"Bearer "+env("SANITY_READ_TOKEN")},signal:AbortSignal.timeout(120000),redirect:"error"
  });
  assert.equal(res.status,200);
  writeFileSync(join(dir,"data.ndjson"),await res.text());
  if(!full)return;
  mkdirSync(join(dir,"assets"));
  const queue=assets(dir);
  const local=new Map();
  for(const root of ["public","src"])for(const rel of list(root)){
    if(!/\.(webp|jpe?g|png|avif|gif)$/i.test(rel))continue;
    const file=join(root,rel);
    local.set(createHash("sha1").update(readFileSync(file)).digest("hex"),file);
  }
  mkdirSync(join(dir,"cdn-variants"));
  console.log("Exported CMS documents:",docs(dir).length,"media:",queue.length);
  async function download(){
    while(queue.length){
      const item=queue.shift();
      const source=local.get(item.sourceHash);
      if(source){
        const original=readFileSync(source);
        if(verifyAsset(item,original)){writeFileSync(item.path,original);continue}
      }
      let variant;
      for(const suffix of ["","?dl=","?dl=original","?dl"]){
        const response=await fetch(item.url.href+suffix,{signal:AbortSignal.timeout(120000),redirect:"error",headers:{Accept:"*/*","Accept-Encoding":"identity"}});
        if(!response.ok){await response.body?.cancel();continue}
        const bytes=Buffer.from(await response.arrayBuffer());
        if(!verifyAsset(item,bytes)){
          if(imageVariant(bytes) && (!variant||bytes.length>variant.length))variant=bytes;
          continue;
        }
        writeFileSync(item.path,bytes);
        break;
      }
      if(!existsSync(item.path)&&variant){
        writeFileSync(join(dir,"cdn-variants",basename(item.path)),variant);
        console.log("::warning::CDN variant preserved separately, original not verified: "+item.sourceHash);
        continue;
      }
      assert.ok(existsSync(item.path),"Cannot fetch original media: "+item.sourceHash);
    }
  }
  const done=await Promise.allSettled(Array.from({length:4},download));
  const failed=done.find(r=>r.status==="rejected");
  if(failed)throw failed.reason;
  console.log("Verified original assets:",list(join(dir,"assets")).length,"CDN variants:",list(join(dir,"cdn-variants")).length);
}
export function connection(raw){
  const host="aws-1-eu-central-1.pooler.supabase.com";
  const user="postgres.huicowbbxpwdsxdazvyl";
  if(!raw)throw Error("Missing database credential");
  if(!/^postgres(ql)?:\/\//.test(raw)){
    return "postgresql://"+user+":"+encodeURIComponent(raw)+"@"+host+":5432/postgres?sslmode=require";
  }
  let parsed;
  try {parsed=new URL(raw)} catch {throw Error("Invalid database URI")}
  const allowedUsers=[user,"squash_backup.huicowbbxpwdsxdazvyl"];
  if(parsed.hostname!==host||!allowedUsers.includes(parsed.username)||!parsed.password||parsed.port!=="5432"||parsed.pathname!=="/postgres"){
    throw Error("Expected production session pooler on port 5432");
  }
  parsed.search="?sslmode=require";
  return parsed.href;
}
function database(dir){
  const url=connection(env("BACKUP_DB_URL"));
  for(const [name,flags] of [["roles",["--role-only"]],["schema",[]],["data",["--data-only","--use-copy"]]]){
    run("supabase",["db","dump","--db-url",url,"--file",join(dir,name+".sql"),...flags]);
  }
}
function store(path,keys){
  const endpoint=env("R2_ENDPOINT"),bucket=env("R2_BUCKET");
  assert.match(endpoint,/^https:\/\/[a-f0-9]{32}(\.eu)?\.r2\.cloudflarestorage\.com$/);
  assert.equal(bucket,"squash-place-backup");
  const aws=(...args)=>run("aws",["--endpoint-url",endpoint,"--region","auto","s3","cp","--only-show-errors",...args]);
  const check=path+".readback.age";
  for(const key of keys){
    const target="s3://"+bucket+"/"+key;
    aws(path,target);
    aws(target,check);
    assert.equal(sha(readFileSync(check)),sha(readFileSync(path)));
    console.log("Verified R2 object",key);
  }
  return check;
}
async function backup(kind){
  assert.ok(["portal","liga"].includes(kind));
  const {day,full,tiers,drill:monthlyDrill}=plan(new Date(),process.argv.includes("--full"));
  const recipient=env("AGE_RECIPIENT");
  assert.match(recipient,/^(age1[a-z0-9]{58}|ssh-ed25519 [A-Za-z0-9+/=]+( [^\r\n]+)?)$/);
  const root=mkdtempSync(join(tmpdir(),"squash-backup-"));
  try{
    const dir=join(root,"content"),archive=join(root,"backup.tar.gz");
    mkdirSync(dir);
    if(kind==="portal")await sanity(dir,full);
    else database(dir);
    pack(dir,archive,kind,full);
    // Only the owner retains a permanent identity. A one-use identity allows a drill on this runner.
    const drill=monthlyDrill||process.argv.includes("--drill");
    const identity=join(root,"drill.key");
    const recipients=["-r",recipient];
    if(drill){
      run("age-keygen",["-o",identity]);
      recipients.push("-r",run("age-keygen",["-y",identity]).toString().trim());
    }
    run("age",[...recipients,"-o",archive+".age",archive]);
    const id=day+"-"+Date.now()+".tar.gz.age";
    const downloaded=store(archive+".age",tiers.map(t=>kind+"/"+t+"/"+id));
    if(drill)execFileSync(process.execPath,["scripts/restore-drill.mjs",downloaded,identity],{
      env:{PATH:process.env.PATH,HOME:root,CI:"true"},stdio:"inherit"
    });
  } finally {rmSync(root,{recursive:true,force:true})}
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  process.umask(0o077);
  if(process.argv[2]==="verify")console.log("Verified",verify(process.argv[3]).kind);
  else await backup(process.argv[2]);
}
