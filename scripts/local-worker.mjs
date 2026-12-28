import {Miniflare} from "miniflare";
import workerd from "workerd";
import fs from 'node:fs';
export function localWorker(root,fixture){
  const config=JSON.parse(fs.readFileSync(root+'/wrangler.json','utf8'));
  const modules=Object.fromEntries(fs.readdirSync(root,{recursive:true})
    .filter(x=>x.endsWith('.mjs'))
    .map(path=>[path.replaceAll('\\','/'),{type:"esm",contents:fs.readFileSync(root+'/'+path,'utf8')}]));
  if(fixture){
    modules["local-fixture.mjs"]={type:"esm",contents:fixture};
    modules[config.main].contents='import "./local-fixture.mjs";\n'+modules[config.main].contents;
  }
  const compatibilityDate=[config.compatibility_date,workerd.compatibilityDate].sort()[0];
  console.log("Lokalni workerd",compatibilityDate,"· Cloudflare",config.compatibility_date);
  return new Miniflare({workers:[{config:{
    name:config.name,compatibilityDate,compatibilityFlags:config.compatibility_flags,
    manifest:{mainModule:config.main,modules}
  }}]});
}
