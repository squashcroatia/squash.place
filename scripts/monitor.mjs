import assert from "node:assert/strict";
import {checkAdminResponse} from "./admin-response.mjs";

const checks=[
  ["https://squash.place/", /href="\/vijesti\//],
  ["https://squash.place/sitemap.xml", /<urlset/],
  ["https://liga.squash.place/", /\?igrac=\d+/],
  ["https://liga.squash.place/admin/", /Administracija Lige Zavrtnica/],
];
await Promise.all(checks.map(async ([url,pattern])=>{
  const start=Date.now();
  const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,200,url);
  const html=await response.text();
  assert.ok(pattern.test(html),"Missing page content: "+url);
  if(url.endsWith("/admin/")) checkAdminResponse(response.headers,html);
  console.log(response.status,url,Date.now()-start,"ms");
}));
