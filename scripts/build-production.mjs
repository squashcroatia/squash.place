import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,existsSync,unlinkSync} from "node:fs";
import assert from "node:assert/strict";

// Generate and validate files only. This command never publishes or changes DNS.
// The Astro adapter updates Wrangler's default deployment target. Never leave
// a production build as the target of an ordinary test deployment.
const redirect=".wrangler/deploy/config.json";
const previous=existsSync(redirect)?readFileSync(redirect):null;
try {
  execFileSync(process.execPath, ["node_modules/astro/bin/astro.mjs","build","--config","astro.worker.config.mjs"], {
    stdio:"inherit", env:{...process.env,SQUASH_BUILD:"production"}
  });
} finally {
  if(previous)writeFileSync(redirect,previous);
  else if(existsSync(redirect))unlinkSync(redirect);
}
const config = JSON.parse(readFileSync("production-dist/server/wrangler.json","utf8"));
assert.equal(config.name,"squash-place-production");
assert.equal(config.workers_dev,false);
assert.equal(config.preview_urls,false);
assert.deepEqual(config.routes,JSON.parse(readFileSync("wrangler.production.jsonc","utf8")).routes);
// The shared source files keep test builds private to search engines.
const assets="production-dist/client/";
writeFileSync(assets+"_headers",readFileSync(assets+"_headers","utf8").replace(/^\s*X-Robots-Tag:[^\n]*\n/m,""));
writeFileSync(assets+"robots.txt","User-agent: *\nDisallow: /admin/\nDisallow: /lige/zavrtnica/admin/\nSitemap: https://squash.place/sitemap.xml\n");
console.log("Produkcijski paket je pripremljen lokalno. Domene nisu aktivirane.");
