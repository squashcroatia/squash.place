// Offline recovery drill. Only accepts a local archive, never a remote database URL.
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,mkdirSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {verify} from "./backup.mjs";
import {DatabaseSync} from "node:sqlite";

process.umask(0o077);
const [archive,identity]=process.argv.slice(2);
assert.ok(archive?.endsWith(".age") && identity,"Expected trusted archive.age and local age identity");
const cwd=mkdtempSync(join(tmpdir(),"restore-drill-"));
const instance="drill"+randomUUID().replaceAll("-","");
const env={PATH:process.env.PATH,HOME:cwd,CI:"true"};
function run(command,args,input){
  try{return execFileSync(command,args,{cwd,env,input,encoding:"utf8",stdio:["pipe","pipe","pipe"]})}
  catch (err) {
    const msg=String(err.stderr||"");
    const line=Number(msg.match(/psql:<stdin>:(\d+):/)?.[1]||0);
    const state=msg.match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1]||"unknown";
    const source=line?input.split("\n")[line-1]||"":"";
    const managed=/^COPY "?(auth|storage)"?\./.test(source);
    const op=source.match(/^(COPY|SET|ALTER|CREATE|GRANT|SELECT|REVOKE|DROP|COMMENT) /)?.[1]||"other";
    const failure=Error(command+" failed in isolated recovery drill: "+state+" "+op+" line "+line);
    failure.managed=(managed || /(?:auth|storage)\./.test(msg)) && ["42P01","42703"].includes(state);
    throw failure;
  }
}
try{
  run("age",["-d","-i",resolve(identity),"-o","backup.tar.gz",resolve(archive)]);
  mkdirSync(join(cwd,"content"));
  run("tar",["-xzf","backup.tar.gz","-C","content"]);
  const dir=join(cwd,"content"),meta=verify(dir);
  if(meta.kind==="portal"){
    const rows=readFileSync(join(dir,"data.ndjson"),"utf8").trim().split("\n").map(line=>JSON.parse(line));
    // Rebuild an isolated document store. Never connect to the production CMS.
    const db=new DatabaseSync(join(cwd,"cms.sqlite"));
    db.exec("CREATE TABLE documents(id TEXT PRIMARY KEY, type TEXT, doc TEXT NOT NULL); BEGIN");
    const insert=db.prepare("INSERT INTO documents VALUES (?,?,?)");
    for(const doc of rows)insert.run(doc._id,doc._type,JSON.stringify(doc));
    db.exec("COMMIT");
    const get=db.prepare("SELECT doc FROM documents WHERE id=?");
    for(const doc of rows)assert.ok(get.get(doc._id).doc===JSON.stringify(doc),"Document mismatch");
    const articles=db.prepare("SELECT count(*) n FROM documents WHERE type='article' AND json_extract(doc,'$.title') IS NOT NULL").get().n;
    assert.ok(articles>0);
    console.log("Restored CMS into isolated SQLite. Documents:",rows.length,"articles:",articles,"assets included:",meta.full);
    db.close();
  } else {
    // Use only a newly created local Supabase Postgres container. No production credentials.
    run("supabase",["init"]);
    const config=join(cwd,"supabase/config.toml");
    writeFileSync(config,readFileSync(config,"utf8").replace(/^project_id = .*$/m,'project_id = "'+instance+'"'));
    assert.ok(readFileSync(config,"utf8").includes('project_id = "'+instance+'"'));
    writeFileSync(config,readFileSync(config,"utf8").replace(/^major_version = \d+/m,"major_version = 17"));
    try{
      run("supabase",["db","start"]);
      const sql=f=>readFileSync(join(dir,f+".sql"),"utf8");
      const data=sql("data");
      const tables=["players","matches","entries","months","admin_users","player_contacts"];
      const checks=tables.map(name=>{
        const block=data.match(new RegExp('^COPY "?public"?\\."?'+name+'"? [^\\n]+\\n([\\s\\S]*?)^\\\\\\.$','m'));
        assert.ok(block,"Missing COPY block for "+name);
        const count=block[1].split("\n").length-1;
        console.log("Expected rows:", name,count);
        return "if (select count(*) from public."+name+") <> "+count+" then raise exception 'Incorrect count'; end if;";
      });
      // Local Supabase provisions its own platform roles. Keep the upstream GRANTs in the archive only.
      // Prevent implicit local GRANTs from broadening the explicit privileges in the dump.
      const statements=["ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;",sql("schema"),"set session_replication_role=replica;",data,
        "set session_replication_role=origin;",
        "do $$ begin "+checks.join("\n")+
        " if exists(select 1 from public.matches m left join public.players p on m.a=p.id left join public.players q on m.b=q.id left join public.months t on t.id=m.month_id where p.id is null or q.id is null or t.id is null) then raise exception 'Invalid references' using errcode='P1002'; end if;"+
        " if exists(select 1 from public.admin_users a left join auth.users u on u.id=a.id where u.id is null) then raise exception 'Missing admin' using errcode='P1003'; end if;"+
        " if has_table_privilege('anon','public.player_contacts','SELECT') then raise exception 'Anonymous contact access' using errcode='P1004'; end if; end $$;"];
      const restore=batch=>run("docker",["exec","-i","supabase_db_"+instance,"psql","-X","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-v","VERBOSITY=verbose","-1","-f","-"],batch.join("\n"));
      try {restore(statements)}
      catch(err){
        if(!err.managed)throw err;
        // A managed schema can be newer than the CLI image. Retry the rolled-back
        // transaction with all app tables, history and the referenced Auth users.
        console.log("::warning::Managed schema mismatch. Testing application data and auth.users only.");
        const blocks=data.match(/^COPY [^\n]+\n[\s\S]*?^\\\.$/gm)||[];
        const app=blocks.filter(b=>/^COPY (?:"?(?:public|league_history)"?\.|"?auth"?\."?users"? )/.test(b));
        assert.ok(app.some(b=>/^COPY "?auth"?\."?users"? /.test(b)));
        assert.ok(app.some(b=>/^COPY "?league_history"?\."?changes"? /.test(b)));
        statements[3]=app.join("\n");
        restore(statements);
      }
      console.log("Restored database, verified six table counts, references and contact permissions.");
    } finally {run("supabase",["stop","--no-backup"])}
  }
} finally {rmSync(cwd,{recursive:true,force:true})}
