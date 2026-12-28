import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,existsSync,unlinkSync} from "node:fs";
import assert from "node:assert/strict";

const app=process.argv[2],live=process.argv[3]==="--production";
assert.ok(["liga","portal"].includes(app));
const redirect=".wrangler/deploy/config.json";
const previous=existsSync(redirect)?readFileSync(redirect):null;
try {
  execFileSync(process.execPath,["node_modules/astro/bin/astro.mjs","build","--config","apps/"+app+"/astro.config.mjs"],{
    stdio:"inherit",env:{...process.env,ASTRO_TELEMETRY_DISABLED:"1",WRANGLER_SEND_METRICS:"false",SQUASH_BUILD:live?"production":"staging"}
  });
} finally {
  if(previous)writeFileSync(redirect,previous);
  else if(existsSync(redirect))unlinkSync(redirect);
}
const dir="split-dist/"+app+(live?"-production":"-staging");
const config=JSON.parse(readFileSync(dir+"/server/wrangler.json"));
assert.equal(config.name,live && app==="portal"?"squash-place-production":"squash-"+app+(live?"":"-staging"));
assert.deepEqual(config.routes??[],live?JSON.parse(readFileSync("apps/"+app+"/wrangler.production.jsonc")).routes:[]);
assert.equal(config.workers_dev,!live);
if(live && app==="portal"){
  const headers=dir+"/client/_headers";
  writeFileSync(headers,readFileSync(headers,"utf8").replace(/^\s*X-Robots-Tag:[^\n]*\n/m,""));
  writeFileSync(dir+"/client/robots.txt","User-agent: *\nDisallow: /admin/\nDisallow: /lige/zavrtnica/admin/\nSitemap: https://squash.place/sitemap.xml\n");
}
console.log("Built "+dir);
