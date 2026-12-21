// Read-only SEO baseline. A public response is not evidence that a specific verified crawler visited.
import assert from "node:assert/strict";
import {parse} from "parse5";
import {topics,guideURL} from "../src/guides.js";
import {appendFileSync} from "node:fs";

const site=process.argv[2];
const prod=site==="https://squash.place";
assert.ok(prod || site==="https://squash-place.squashcroatia.workers.dev");
async function read(path){
  const res=await fetch(site+path,{redirect:"manual",signal:AbortSignal.timeout(25000)});
  assert.equal(res.status,200,path);
  return {text:await res.text(),robots:res.headers.get("x-robots-tag")||""};
}
const {text:robots}=await read("/robots.txt");
const {text:xml}=await read("/sitemap.xml");
const paths=Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g),m=>new URL(m[1]).pathname);
const checklist=["/","/za-pocetnike/","/hrvatska/squash-tereni/","/squash/","/squash/zagreb/",...topics.map(t=>guideURL(t.slug))];
const report=["## SEO pregled · "+site,new Date().toISOString(),"","Sitemap · "+new Set(paths).size+" jedinstvenih URL-ova","",
  "Putanja | Riječi | H2 | Vanjske poveznice | Indeksiranje dopušteno",
  "---|---:|---:|---:|---"];
for (const path of checklist.filter(p=>paths.includes(p))){
  const {text,robots:header}=await read(path);
  const links=new Set();
  let labels=header,body="",headings=0;
  function walk(node,inside=false) {
    if(["script","style","svg","template"].includes(node.tagName))return;
    if(node.tagName==="main")inside=true;
    const attr=k=>node.attrs?.find(a=>a.name===k)?.value;
    if(node.tagName==="meta" && attr("name")==="robots")labels+=" "+attr("content");
    if(inside){
      if(node.nodeName==="#text")body+=" "+node.value;
      if(node.tagName==="h2")headings++;
      if(node.tagName==="a" && /^https?:/.test(attr("href")) && new URL(attr("href")).origin!==site)links.add(attr("href"));
    }
    for(const n of node.childNodes||[]) walk(n,inside);
  }
  walk(parse(text));
  const index=!/noindex/i.test(labels);
  assert.equal(index,prod,path);
  report.push([path,body.trim().split(/\s+/).length,headings,links.size,index?"da":"ne"].join(" | "));
}
report.push("","### Javne upute za robote","","~~~",robots.trim(),"~~~",
"Broj riječi i poveznica služi za usporedbu izdanja. Ovaj pregled ne mjeri stvarne posjete robota ili citate u odgovorima AI sustava.","");
console.log(report.join("\n"));
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report.join("\n"));
