import assert from "node:assert/strict";
import {readFile,access} from "node:fs/promises";
const path=p=>new URL("../dist/"+p,import.meta.url);
const read=p=>readFile(path(p),"utf8");
for(const p of ["index.html","hrvatska/index.html","svijet/index.html","juniori/index.html","za-pocetnike/index.html","media/index.html","pretraga/index.html","hrvatska/squash-tereni/index.html","vijesti/franka-vidovic-quito-2026/index.html","sitemap.xml"])await access(path(p));
const index=await read("index.html");assert.ok(index.includes("Najnovije vijesti"));assert.ok(index.includes("noindex"));assert.ok(!index.includes('class="directory-link"'));
const courts=await read("hrvatska/squash-tereni/index.html");for(const value of ["Dubrovnik (Orašac)","Čavle (Buzdohanj)","Poreč (Tar)","Squasher","hello@squasher.hr"])assert.ok(courts.includes(value),value);
assert.ok((await read("media/index.html")).includes("SQUASHTV"));
assert.ok((await read("za-pocetnike/index.html")).includes("Osnovna pravila squasha"));
assert.ok((await read("pretraga/index.html")).includes("Squasher"));
for(const slug of ["czech-junior-open-2026","slovenian-junior-open-2026","austrian-junior-open-2026","croatian-junior-open-2026","european-junior-individual-u19-2026","italian-junior-open-2026","dutch-junior-open-2026","european-junior-open-2026","slovak-junior-open-2026","hungarian-junior-open-2026","polish-junior-open-2026","balkan-squash-championships-2026"]){try{await access(path("vijesti/"+slug+"/index.html"));throw new Error("Draft exposed: "+slug);}catch(e){if(e.code!=="ENOENT")throw e;}}
console.log("Static build smoke checks passed.");
