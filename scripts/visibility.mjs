import {parse} from "parse5";
import {appendFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {sources} from "../src/outreach.js";

export function destinations(html,base){
  const found=new Set();
  function walk(node){
    if(node.tagName==="a"){
      const href=node.attrs.find(a=>a.name==="href")?.value;
      if(href) try{
        const u=new URL(href,base);
        if(["https:","http:"].includes(u.protocol) && ["squash.place","www.squash.place","liga.squash.place"].includes(u.hostname))
          found.add(u.hostname+u.pathname);
      }catch{ /* skip malformed links */ }
    }
    for(const child of node.childNodes||[]) walk(child);
  }
  walk(parse(html));
  return [...found];
}

export async function inspect(source,request=fetch){
  try{
    const res=await request(source.href,{signal:AbortSignal.timeout(15000),redirect:"manual"});
    if(!res.ok || !res.headers.get("content-type")?.includes("text/html")) return "Provjeriti ručno (HTTP "+res.status+")";
    const text=await res.text();
    if(!/<a\s/i.test(text) || /<title>[^<]*(captcha|just a moment|access denied)/i.test(text)) return "Provjeriti ručno";
    const links=destinations(text,source.href);
    return links.length ? "Pronađeno odredišta na portalu – "+links.length : "Nema poveznice u HTML-u";
  }catch{return "Nedostupno pri provjeri";}
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const report=["## Vidljivost portala · "+new Date().toISOString().slice(0,10),"",
    "| Provjerena stranica | Nalaz |","|---|---|"];
  for(const s of sources) report.push("| ["+s.name+"]("+s.href+") | "+await inspect(s)+" |");
  report.push("","Provjera obuhvaća samo početni HTML navedenih adresa. Učitavanje skriptama i druge stranice iste domene nisu obuhvaćene.",
    "","### Mjesečna usporedba",
    "Usporedite posljednjih 28 dovršenih dana s prethodnih 28. Podatke koji se još obrađuju ostavite praznima.",
    "- [Google – klikovi, prikazi, CTR i pozicija](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Asquash.place)",
    "- [Google – domene i povezane stranice](https://search.google.com/search-console/links?resource_id=sc-domain%3Asquash.place)",
    "- [Bing – poveznice](https://www.bing.com/webmasters/backlinks?siteUrl=https://squash.place/)",
    "- [Bing AI – citati i citirane stranice](https://www.bing.com/webmasters/aiperformance?siteUrl=https://squash.place/)",
    "- Cloudflare – portal_referral prema kanalu i stranici odvojeno od ai_crawler. Prije produkcijske objave raspoloživi su samo testni događaji.");
  console.log(report.join("\n"));
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,report.join("\n")+"\n");
}
