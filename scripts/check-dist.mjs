import assert from "node:assert/strict";
import {readFile,access,readdir} from "node:fs/promises";
import {fetchPublishedContent} from "../src/lib/sanity.js";
const path=p=>new URL("../dist/"+p,import.meta.url);
const read=p=>readFile(path(p),"utf8");
for(const p of ["index.html","hrvatska/index.html","svijet/index.html","juniori/index.html","za-pocetnike/index.html","media/index.html","pretraga/index.html","hrvatska/squash-tereni/index.html","vijesti/franka-vidovic-quito-2026/index.html","sitemap.xml"])await access(path(p));
const index=await read("index.html");assert.ok(index.includes("Najnovije vijesti"));assert.ok(index.includes('content="index, follow, max-image-preview:large"'));assert.ok(!index.includes('content="noindex, nofollow"'));assert.ok(!index.includes('class="directory-link"'));
const robots=await read("robots.txt");assert.ok(robots.includes("Allow: /"));assert.ok(!/^Disallow:\s*\/\s*$/m.test(robots));assert.ok(robots.includes("Sitemap: https://squash.place/sitemap.xml"));
const headers=await read("_headers");assert.ok(headers.includes("https://:worker.:account.workers.dev/*\n  X-Robots-Tag: noindex, nofollow"));assert.ok(!headers.includes("https://squash.place/*"));
const courts=await read("hrvatska/squash-tereni/index.html");for(const value of ["Dubrovnik (Orašac)","Čavle (Buzdohanj)","Poreč (Tar)","Squasher","hello@squasher.hr"])assert.ok(courts.includes(value),value);
assert.ok((await read("media/index.html")).includes("SQUASHTV"));
const beginners=await read("za-pocetnike/index.html");assert.ok(beginners.includes("Kako početi"));assert.ok(beginners.includes("hello@squasher.hr"));assert.ok(beginners.includes("Gdje igrati squash?"));
const croatia=await read("hrvatska/index.html");assert.ok(croatia.includes("balkan-squash-championships-2026"));assert.ok(!index.includes(">Junior Squash</a>"));assert.ok(!(await read("media/index.html")).includes("Pristup prema izvoru"));
assert.ok((await read("pretraga/index.html")).includes("Squasher"));
const published=await fetchPublishedContent();
const guides=published.articles.filter(a=>a.category==="Za početnike"&&a.slug.current!=="gdje-igrati-squash");
for(const guide of guides)assert.ok(beginners.includes(`/vijesti/${guide.slug.current}/`),`Missing published guide: ${guide.slug.current}`);
const expected=published.articles.map(a=>a.slug.current).sort();
const actual=(await readdir(path("vijesti"),{withFileTypes:true})).filter(d=>d.isDirectory()).map(d=>d.name).sort();
assert.deepEqual(actual,expected,"Only published articles must have generated routes");
for(const a of published.articles.filter(a=>a.category==="Junior Squash"&&a.results?.length)){
 const html=await read("vijesti/"+a.slug.current+"/index.html");assert.ok(html.includes('class="results-table"'),a.slug.current);assert.ok(!html.includes("editorialNote"),a.slug.current);
}
console.log("Static build smoke checks passed.");
