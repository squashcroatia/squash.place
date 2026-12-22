import lighthouse from "lighthouse";
import {launch} from "chrome-launcher";
import {appendFileSync} from "node:fs";
import assert from "node:assert/strict";

const site="https://squash-place.squashcroatia.workers.dev";
const pages=["/","/vijesti/zg-open-2026-zavrtnica/","/squash/zagreb/","/lige/zavrtnica/","/kalendar/"];
const chrome=await launch({chromeFlags:["--headless=new","--disable-extensions","--disable-gpu","--no-first-run"]});
const summary=["## Lighthouse · mobilni pregled testnog portala","",
  "Putanja | Brzina | Pristupačnost | Dobre prakse | SEO | LCP (s) | CLS | TBT (ms) | KB",
  "---|---:|---:|---:|---:|---:|---:|---:|---:"];
const warnings=[];
try {
  for(const path of pages){
    const {lhr}=await lighthouse(site+path,{port:chrome.port,logLevel:"error",output:"json",onlyCategories:["performance","accessibility","best-practices","seo"]});
    if(lhr.runtimeError)throw Error(lhr.runtimeError.message);
    assert.equal(lhr.finalDisplayedUrl,site+path);
    const metric=key=>lhr.audits[key].numericValue;
    const scores=["performance","accessibility","best-practices","seo"].map(c=>Math.round(100*lhr.categories[c].score));
    const lcp=metric("largest-contentful-paint"),cls=metric("cumulative-layout-shift"),tbt=metric("total-blocking-time"),kb=metric("total-byte-weight")/1024;
    const row=[path,...scores,(lcp/1000).toFixed(2),cls.toFixed(3),Math.round(tbt),Math.round(kb)].join(" | ");
    summary.push(row);
    console.log(row);
    console.log(Object.values(lhr.audits).filter(a=>a.score!==null && a.score<0.9 && a.scoreDisplayMode==="binary").map(a=>a.id).join(", "));
    if(scores[0]<95 || scores[1]<95 || scores[2]<95 || lcp>2500 || cls>0.1 || tbt>200 || kb>600)
      warnings.push(path);
  }
} finally {
  await chrome.kill();
}
summary.push("","Testni portal namjerno koristi noindex. TBT je laboratorijska mjera blokiranja. INP treba provjeriti na stvarnim posjetima.");
if(warnings.length) console.log("::warning::Provjeri rezultate Lighthousea za "+warnings.join(", "));
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary.join("\n")+"\n");
