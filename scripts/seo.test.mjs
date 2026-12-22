import test from "node:test";
import assert from "node:assert/strict";
import {portalMap,profileEntity,breadcrumbs,itemList} from "../src/seo.js";

test("Karta zadržava stare vijesti, a samo zadnjih 48 sati dobiva oznake za Google News",()=>{
  const now=Date.parse("2026-12-21T12:00:00Z");
  const entries=[0,47,48,49,-2].map((hours,i)=>({slug:"v"+i,title:"A & B <C>",publishedAt:new Date(now-hours*3600000).toISOString()}));
  const paths=entries.map(a=>"/vijesti/"+a.slug+"/");
  const map=portalMap([...paths,paths[0]],entries,"https://squash.place",now);
  assert.equal(map.match(/<loc>/g).length,5);
  assert.equal(map.match(/<news:news>/g).length,2);
  assert.match(map,/A &amp; B &lt;C&gt;/);
  assert.doesNotMatch(map,/v[234]\/<\/loc><news:news>/);
});
test("Klubovi i poveznice u navigaciji",()=>{
  const p={name:"Klub",type:"klubovi"};
  const url=new URL("https://squash.place/klubovi/primjer/");
  assert.equal(profileEntity({...p,type:"klubovi"},url.href)["@type"],"SportsOrganization");
  assert.equal(itemList([p]).numberOfItems,1);
  assert.deepEqual(breadcrumbs(url,p.name,null,p).itemListElement.map(i=>i.item),[url.origin+"/",url.origin+"/profili/",url.href]);
});

import {courtCities} from "../src/court-cities.js";
import directory from "../src/content/squash-tereni.json" with {type:"json"};
import {courtList} from "../src/seo.js";

test("Gradski vodiči obuhvaćaju svaku lokaciju jednom i čuvaju adresu naselja",()=>{
  const cities=courtCities();
  assert.equal(new Set(cities.map(c=>c.href)).size,cities.length);
  assert.deepEqual(cities.flatMap(c=>c.courts.map(v=>v.name)).sort(),directory.map(v=>v.name).sort());
  assert.deepEqual(courtCities([]),[]);
  const rijeka=cities.find(c=>c.slug==="rijeka");
  const list=courtList(rijeka.courts,"https://squash.place",rijeka.href);
  assert.deepEqual(list.itemListElement.map(e=>e.item.address.addressLocality).sort(),["Buzdohanj","Kostrena"]);
  assert.ok(list.itemListElement.every(e=>e.item.url.startsWith("https://squash.place/squash/rijeka/#")));
});

import {topics,guides,guideURL} from "../src/guides.js";
import {edition} from "../src/sanity.js";

test("Vodiči imaju jedinstvene putanje, izvore i poveznice, bez sudara s gradovima",()=>{
  const preview=guides({},false);
  assert.equal(preview.length,12);
  const all=[...preview,...courtCities()].map(a=>a.href);
  assert.equal(all.length,new Set(all).size);
  for (const article of preview) {
    assert.ok(article.sources.length && article.sources.every(s=>new URL(s.url).protocol==="https:"));
    assert.ok(article.body.filter(b=>b.style==="h2").length>=3);
    assert.ok(article.see.every(s=>topics.some(t=>t.slug===s && t.slug!==article.slug)));
  }
});
test("Produkcija vodiče čita samo iz objavljenih članaka i ne prikazuje ih u vijestima",()=>{
  const row={title:"Pravila igre",slug:"vodic-pravila",_createdAt:"2026-12-21T11:00:00Z"};
  assert.deepEqual(guides(edition([{...row,_id:"drafts.demo"}]),true),[]);
  const live=edition([{...row,_id:"demo"}]);
  assert.equal(live.articles.length,0);
  assert.deepEqual(guides(live,true).map(g=>g.href),[guideURL("pravila")]);
});

import {relatedLinks,contextFor} from "../src/related.js";
const pathsFor=(article,others=[],courts)=>relatedLinks(article,[article,...others],courts).map(l=>l.href);
test("Isto natjecanje, grad i raniji izvještaj imaju prednost",()=>{
  const article={slug:"raspored",title:"Croatian Junior Open u Zagrebu"};
  const previous={slug:"croatian-junior-open-2026"};
  assert.deepEqual(pathsFor(article,[{slug:"drugi-junior-open"},previous]),[
    "/natjecanja/croatian-junior-open/","/squash/zagreb/","/vijesti/croatian-junior-open-2026/"
  ]);
  assert.ok(!pathsFor(article,[],[]).includes("/squash/zagreb/"));
  assert.deepEqual(pathsFor({slug:"malta-masters",paragraphs:["Prije toga u Zagrebu"]},[{slug:"junior-open"}]),["/kalendar/#masters"]);
  assert.deepEqual(pathsFor({slug:"osvrt",title:"Riječ trenera o finalu"}),[]);
});
test("Lige i lokalni klubovi povezani su s odgovarajućim gradom",()=>{
  assert.deepEqual(pathsFor({slug:"kolo",title:"SQUASHer liga u Brijestu"}),[
    "/natjecanja/squasher-liga/","/squash/osijek/","/klubovi/squasher-osijek/"
  ]);
  assert.ok(pathsFor({slug:"prvenstvo",summary:"Turnir u Čakovcu"}).includes("/klubovi/squash-klub-medimurje-cakovec/"));
  assert.ok(pathsFor({slug:"susret",tags:["Squash klub Brod"]}).includes("/squash/slavonski-brod/"));
  assert.ok(pathsFor({slug:"novi-termin",tags:["Liga Zavrtnica"]}).includes("/natjecanja/liga-zavrtnica/"));
  assert.equal(contextFor({slug:"finale",title:"Finale u Đakovu"},courtCities()).city.slug,"djakovo");
});
test("Ručni odabir skriva upute iz oznaka i dopušta samo javne ciljeve bez duplikata",()=>{
  const tags=["Masters",...["https://example.org/","/igraci/test/","/vijesti/naslov/","/squash/pravila/","/squash/rijeka/","/squash/rijeka/","/kalendar/#juniori","/vijesti/test/","/squash/pula/"].map(s=>"Poveži: "+s)];
  const row=edition([{title:"Naslov",slug:"naslov",_createdAt:"2026-12-01T12:00:00Z",tags}]).lead;
  assert.deepEqual(row.tags,["Masters"]);
  assert.deepEqual(pathsFor(row,[{slug:"test",title:"Test"}]),["/squash/rijeka/","/kalendar/#juniori","/vijesti/test/"]);
  assert.deepEqual(pathsFor({...row,relatedPaths:["isključeno"]}),[]);
});

import {crawlerVisit} from "../src/crawler.js";
test("Posjeti robota ne uključuju privatne podatke, administraciju i pogreške",()=>{
  const req=new Request("https://example.org/?q=test",{headers:{"user-agent":"Mozilla (compatible; GPTBot/1.2)"}});
  const html=new Response("",{headers:{"content-type":"text/html; charset=utf-8"}});
  assert.deepEqual(crawlerVisit(req,"/vijesti/",html),{event:"ai_crawler",agent:"GPTBot",path:"/vijesti/"});
  for(const path of ["/admin/","/lige/zavrtnica/admin/","/pretraga/","/igraci/test/"]) assert.equal(crawlerVisit(req,path,html),undefined);
  assert.equal(crawlerVisit(req,"/",new Response(null,{status:404})),undefined);
  assert.equal(crawlerVisit(new Request(req.url),"/",html),undefined);
});
test("Ista lokacija u klubu i gradskom imeniku",()=>{
  const court=directory[0];
  const club=profileEntity({type:"klubovi",court},"https://example.org/klubovi/test/");
  assert.equal(club.location["@id"],courtList([court],"https://example.org","/squash/osijek/").itemListElement[0].item["@id"]);
});
test("Datum izmjene se ne izvodi iz trenutka izgradnje",()=>{
  const articles=[{slug:"a",modified:"2026-01-02"},{slug:"b",modified:"2028-01-01"}];
  const xml=portalMap(["/","/vijesti/a/","/vijesti/b/"],articles,"https://example.org",Date.parse("2026-03-05"));
  assert.equal(xml.match(/<lastmod>/g).length,1);
  assert.ok(xml.includes("<lastmod>2026-01-02T00:00:00.000Z</lastmod>"));
});

import {imageObject,indexPhotos,photoText} from "../src/image-seo.js";
import {asPhoto} from "../src/sanity.js";
test("Slike u sitemapu, izrez i uklanjanje duplikata, ilustracija i probnih slika",()=>{
  const photo=asPhoto({ref:"image-abc-2400x1200-webp",alt:"Teren",crop:{left:0.1,right:0.1},credit:"Fotografija. Paul Harries / PSA World Championships"});
  const other=asPhoto({ref:"image-xyz-360x540-jpg",alt:"Medalje",credit:"Organizator"});
  const story={slug:"test",photo,inlinePhotos:[other,photo],galleryPhotos:[{...other,previewOnly:true,src:"private"},{...other,src:"illustration",ai:true}]};
  const urls=indexPhotos(story);
  assert.deepEqual(urls,[photo,other]);
  const obj=imageObject(photo);
  assert.equal(obj.creator.name,"Paul Harries");
  assert.equal(obj.width,1600);
  assert.equal(obj.height,1000);
  assert.equal(imageObject(other).creator,undefined);
  const xml=portalMap(["/vijesti/test/"],[story],"https://example.org");
  assert.equal(xml.match(/<image:loc>/g).length,2);
  assert.ok(xml.includes("&amp;rect=240,0,1920,1200") && !xml.includes("private") && !xml.includes("illustration"));
});
test("Ispravak opisa ne zamjenjuje nove podatke urednika",()=>{
  const ref="image-fba704ae5d0167ae24ddfbf7c06d1923129e7fde-960x1533-webp";
  assert.match(photoText(ref,"LA 2028 logo","").alt,/olimpijskih krugova/);
  assert.deepEqual(photoText(ref,"Novi opis","Novi potpis"),{alt:"Novi opis",caption:"Novi potpis"});
});

import {referralVisit} from "../src/crawler.js";
import {destinations,inspect} from "./visibility.mjs";
test("Dolasci s tražilica i AI servisa bez korisničkih upita i privatnih stranica",()=>{
  const html=new Response("",{headers:{"content-type":"text/html"}});
  const via=(referer,path="/kalendar/",ua="Browser")=>referralVisit(new Request("https://example.org/",{headers:{referer,"user-agent":ua}}),path,html);
  assert.deepEqual(via("https://www.google.hr/search?q=privatno"),{event:"portal_referral",channel:"Google",path:"/kalendar/"});
  assert.equal(via("https://chatgpt.com/c/abc").channel,"ChatGPT");
  for(const path of ["/admin/","/lige/zavrtnica/","/pretraga/"]) assert.equal(via("https://bing.com/",path),undefined);
  assert.equal(via("https://google.com.example.org/"),undefined);
  assert.equal(via("https://bing.com/","/","Googlebot"),undefined);
});
test("Izvještaj prepoznaje stvarne poveznice i izdvaja neuspješne odgovore",async()=>{
  const href="https://example.org";
  assert.deepEqual(destinations('<a href="https://squash.place/lige/?q=1">A</a><a href="//squash.place/lige/#x">B</a><a href="https://squash.place.example.org/">C</a>',href),["squash.place/lige/"]);
  assert.match(await inspect({href},async()=>new Response(null,{status:403})),/403/);
  assert.match(await inspect({href},async()=>new Response("<html></html>",{headers:{"content-type":"text/html"}})),/ručno/);
});
