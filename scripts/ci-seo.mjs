import {topics,guideURL} from "../src/guides.js";
import assert from "node:assert/strict";
import {parse} from "parse5";
const site=process.argv[2];
const prod=site==="https://squash.place";
assert.ok(prod || site==="https://squash-place.squashcroatia.workers.dev");
async function get(path){
  const res=await fetch(site+path,{redirect:"manual",signal:AbortSignal.timeout(30000)});
  assert.equal(res.status,200,path);
  return [await res.text(),res.headers.get("x-robots-tag")||""];
}
const [robots]=await get("/robots.txt");
if(prod){
  assert.match(robots,/Sitemap: https:\/\/squash\.place\/sitemap\.xml/);
  assert.doesNotMatch(robots,/^Disallow:\s*\/\s*$/m);
}else assert.match(robots,/^Disallow:\s*\/\s*$/m);
const [xml]=await get("/sitemap.xml");
assert.ok(xml.includes("xmlns:news="));
const paths=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>{
  const u=new URL(m[1]);assert.equal(u.origin,site);return u.pathname;
});
assert.equal(paths.length,new Set(paths).size);
assert.ok(paths.includes("/") && paths.includes("/profili/") && paths.includes("/hrvatska/squash-tereni/"));
assert.ok(!paths.some(p=>p.includes("/admin/")||p==="/pretraga/"||p.startsWith("/lige/zavrtnica/")));
assert.ok(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
const imageMap=new Map();
for(const [,url,body] of xml.matchAll(/<url><loc>(.*?)<\/loc>([\s\S]*?)<\/url>/g)){
  const images=[...body.matchAll(/<image:loc>(.*?)<\/image:loc>/g)].map(m=>m[1].replaceAll("&amp;","&"));
  assert.equal(new Set(images).size,images.length,url);
  if(images.length) imageMap.set(url,images);
}
assert.ok(imageMap.size>0);
const changes=new Map([...xml.matchAll(/<loc>(.*?)<\/loc><lastmod>(.*?)<\/lastmod>/g)].map(m=>[m[1],m[2]]));
assert.ok(changes.size>0);
const [rss]=await get("/rss.xml");
const linksRSS=[...rss.matchAll(/<guid>(.*?)<\/guid>/g)].map(m=>m[1]);
assert.ok(linksRSS.length && linksRSS.length<=30 && new Set(linksRSS).size===linksRSS.length);
for(const link of linksRSS){
  const u=new URL(link);
  assert.ok(u.origin===site && paths.includes(u.pathname) && /^\/vijesti\/(?!vodic-)[^/]+\/$/.test(u.pathname),link);
}
const locations=new Set(),references=new Set();
const titles=new Set(), descriptions=new Set();
assert.ok(!paths.some(path=>path.startsWith("/igraci/")));
const [search]=await get("/pretraga.json");
assert.ok(!search.includes("/igraci/"));
for(const slug of ["franka-vidovic","martin-kegel","dora-rezic","igor-levak","paul-coll"]){
  const res=await fetch(site+"/igraci/"+slug+"/",{redirect:"manual",signal:AbortSignal.timeout(15000)});
  assert.equal(res.status,410,slug);
  assert.match(res.headers.get("x-robots-tag"),/noindex/);
  await res.body?.cancel();
}
assert.ok(paths.includes("/za-klubove/") && search.includes('"/za-klubove/"'));
const guidePaths=topics.map(t=>guideURL(t.slug));
assert.ok(paths.includes("/squash/") && search.includes('"/squash/"'));
const [hub]=await get("/squash/");
for (const path of guidePaths) {
  if (prod && !paths.includes(path)) continue;
  assert.ok(paths.includes(path) && hub.includes('href="'+path+'"') && search.includes('"'+path+'"'),path);
  assert.ok(!search.includes("/vijesti/vodic-"));
}
const calendarIds=new Set(),calendarLinks=new Set();
const iter=paths.values();
async function worker(){
  for(const path of iter){
    const [html,header]=await get(path);
    const nodes=[];
    function walk(n){if(n.tagName)nodes.push({tag:n.tagName,...Object.fromEntries(n.attrs.map(a=>[a.name,a.value])),text:n.childNodes?.[0]?.value});for(const c of n.childNodes||[])walk(c)}
    walk(parse(html));
    const find=(tag,key,value)=>nodes.find(n=>n.tag===tag&&n[key]===value);
    const meta=name=>find("meta","name",name)?.content;
    const url=site+path;
    assert.equal(nodes.filter(n=>n.tag==="h1").length,1,path);
    assert.equal(find("link","rel","canonical")?.href,url,path);
    assert.equal(find("meta","property","og:url")?.content,url,path);
    assert.ok(find("meta","property","og:image")?.content?.startsWith("https://"),path);
    const title=nodes.find(n=>n.tag==="title")?.text,description=meta("description");
    assert.ok(title?.trim()&&!titles.has(title),path+" title");
    assert.ok(description?.trim()&&!descriptions.has(description),path+" description");
    titles.add(title);descriptions.add(description);
    assert.equal(/noindex/i.test(header+" "+meta("robots")),!prod,path);
    assert.match(meta("robots"),prod?/max-image-preview:large/:/noindex/);
    const data=JSON.parse(find("script","type","application/ld+json").text);
    assert.equal(data.url,url,path);
    const photos=Array.isArray(data.image) ? data.image : [];
    assert.deepEqual(photos.map(p=>p.contentUrl),imageMap.get(url) || [],path);
    for(const photo of photos){
      assert.ok(photo["@type"]==="ImageObject" && photo.description.trim() && photo.width>0 && photo.height>0,path);
      const img=find("img","src",photo.contentUrl);
      assert.ok(img && img.alt===photo.description && img.srcset && img.sizes,path);
      assert.equal(new URL(photo.contentUrl).origin,"https://cdn.sanity.io",path);
      if(photo.creator) assert.ok(photo.creditText && html.includes(photo.creator.name),path);
    }
    if(data["@type"]==="NewsArticle"){
      const lead=find("img","fetchpriority","high");
      assert.ok(lead?.alt?.trim() && lead.loading==="eager" && lead.srcset,path);
    }
    assert.equal(find("link","type","application/rss+xml")?.href,site+"/rss.xml",path);
    if(data.dateModified || changes.has(url)){
      assert.equal(new Date(data.dateModified).toISOString(),changes.get(url),path);
      assert.ok(Date.parse(data.dateModified)<=Date.now(),path);
    }
    if(path==="/hrvatska/squash-tereni/"){
      for(const {item} of data.mainEntity.itemListElement) locations.add(item["@id"]);
      assert.equal(locations.size,data.mainEntity.numberOfItems);
    }else{
      for(const {item} of data.mainEntity?.itemListElement ?? [])
        if(item["@type"]==="SportsActivityLocation") references.add(item["@id"]);
      if(data.mainEntity?.location) references.add(data.mainEntity.location["@id"]);
    }
    assert.ok(data.publisher?.logo,path);
    if(path!=="/")assert.equal(data.breadcrumb?.itemListElement?.at(-1)?.item,url,path);
    assert.ok(!html.includes("/igraci/") && !html.includes("/profili/#igraci"),path+" poveznica na uklonjeni profil");
    if(guidePaths.includes(path) || path==="/za-pocetnike/"){
      assert.equal(data["@type"],"Article",path);
      assert.equal(data.breadcrumb.itemListElement.at(-2).item,site+"/squash/",path);
      assert.ok(nodes.some(n=>n.tag==="h2") && data.headline && data.author,path);
    }
    if(path==="/za-klubove/"){
      for(const {item} of data.mainEntity.itemListElement){
        const u=new URL(item.url);
        assert.ok(u.origin===site && paths.includes(u.pathname) && find("a","href",u.pathname),item.url);
      }
      assert.ok(data.mainEntity.numberOfItems>4);
    }
    if(path==="/kalendar/") for(const n of nodes) if(n.id) calendarIds.add(n.id);
    const links=nodes.filter(n=>n["data-related"]).map(n=>n["data-related"]);
    assert.ok(links.length<=3 && links.length===new Set(links).size,path);
    for(const href of links){
      const target=new URL(href,site);
      assert.ok(target.origin===site && paths.includes(target.pathname) && target.pathname!==path,path+" → "+href);
      assert.ok(find("a","href",href),href);
      if(target.hash) calendarLinks.add(target.hash.slice(1));
    }
    if(path.startsWith("/klubovi/"))assert.equal(data.mainEntity?.["@type"],"SportsOrganization",path);
    if(path==="/hrvatska/squash-tereni/")assert.equal(data.mainEntity.itemListElement[0].item["@type"],"SportsActivityLocation");
    if(path.startsWith("/ranking/")||["/kalendar/","/profili/"].includes(path))assert.ok(data.mainEntity.numberOfItems>0,path);
    if(/^\/vijesti\/.+\//.test(path)){
      assert.equal(data["@type"],"NewsArticle",path);
      assert.ok(data.headline && data.author && Number.isFinite(Date.parse(data.datePublished)),path);
    }
  }
}
await Promise.all([worker(),worker(),worker()]);
for(const id of references) assert.ok(id && locations.has(id),id);
console.log("Slike",imageMap.size,"stranica",new Set([...imageMap.values()].flat()).size,"različitih slika");
console.log("RSS",linksRSS.length,"lastmod",changes.size,"lokacije",locations.size);
for(const id of calendarLinks) assert.ok(calendarIds.has(id),id);
console.log("SEO OK",site,paths.length,"URL, bez poveznica na profile igrača");

await import("./guide-audit.mjs");
