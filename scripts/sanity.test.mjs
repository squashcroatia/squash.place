import test from "node:test";
import assert from "node:assert/strict";
import { asPhoto, edition, forPage, guideSlug } from "../src/sanity.js";
import { carouselSelection } from "../src/news-format.js";
import portfolio from "../src/content/sanity-catalog.json" with {type:"json"};

const cover = {ref:"image-abc123-1400x900-webp",alt:"Utakmica",credit:"Autor"};
const example = {_id:"abc", slug:"vijest", category:"Hrvatska", title:"Rezultat", mainImage:cover,
  publishedAt:"2026-12-16T08:03:00Z",text:"Prvi set.\nDrugi set."};

test("Vrtuljak bira tri najnovije objave prema vremenu, ne prema oznakama", () => {
  const {articles} = edition([
    {...example,slug:"oi",tags:["Vrtuljak 2","OI"]},
    {...example,slug:"zg",publishedAt:"2026-12-16T08:02:00Z",tags:["Vrtuljak 1","Istaknuto"]},
    {...example,slug:"sp",publishedAt:"2026-12-16T09:00:00+01:00"},
    {...example,slug:"staro",publishedAt:"2026-12-15T20:00:00Z",tags:["Vrtuljak 3"]},
  ]);
  assert.deepEqual(carouselSelection(articles).map(a=>a.slug),["oi","zg","sp"]);
  assert.deepEqual(articles.find(a=>a.slug==="oi").tags,["OI"]);
  assert.equal(carouselSelection([{...example, publishedAt:"2026-12-17"},...articles])[0].slug,"vijest");
  assert.deepEqual(carouselSelection(articles.slice(0,1)),articles.slice(0,1));
  assert.deepEqual(carouselSelection([]),[]);
});

test("Juniori i seniori ostaju u zasebnim skupinama", () => {
  const results=["Juniori","Seniori"].flatMap(division=>["1.","2.","3."].map(placement=>({division,placement})));
  assert.deepEqual(edition([{...example,results:[...results].reverse()}]).lead.results, results);
});

test("Nova vijest dobiva oznake iz rezultata i zadržava samo konačni ESF poredak", () => {
  const esf = "https://esf.tournamentsoftware.com/sport/";
  const standings = esf + "winners.aspx?id=1";
  const report = "https://example.org/report";
  const data = {...example, tags:["Juniori", "Ana Horvat"],
    results:[
      {player:"Marko Marić",division:"BU15",placement:"1."},
      {player:"Ana Horvat",division:"GU17",placement:"3."},
      {player:"Iva Kovač",division:"GU11",placement:"2."},
      {player:"Ivan Ivić",division:"BU11",placement:"1."},
      {player:"Ana Horvat",division:"GU11",placement:"1."},
    ],
    sources:[esf+"player.aspx?id=1",esf+"players.aspx?id=1",esf+"draws.aspx?id=1",
      "https://wsf.tournamentsoftware.com/sport/players.aspx?id=2",standings,standings,report].map(url=>({url})),
  };
  const story = edition([data]).lead;
  assert.deepEqual(story.results.map(r=>[r.division,r.placement]), [
    ["GU11","1."],["GU11","2."],["GU17","3."],["BU11","1."],["BU15","1."],
  ]);
  assert.deepEqual(story.tags,["Juniori","Ana Horvat","Marko Marić","Iva Kovač","Ivan Ivić"]);
  assert.deepEqual(story.sources.map(s=>s.url),[standings,report]);
  const index = edition([{...data,results:undefined,resultPlayers:data.results.map(r=>r.player)}]).lead;
  assert.deepEqual(index.tags,story.tags);
});

test("Svaki novi zahtjev čita samo objavljeno izdanje",async()=>{
  let results=[example];
  let calls=0;
  const get=async url=>{
    calls++;
    assert.equal(url.hostname,"lcj9mo6y.api.sanity.io");
    assert.equal(url.searchParams.get("perspective"),"published");
    assert.equal(url.searchParams.get("$detail"),'"vijest"');
    assert.doesNotMatch(url.searchParams.get("query"),/editorialNote/);
    assert.match(url.searchParams.get("query"),/"courts":/);
    return Response.json({result:{news:results,courts:[{_id:"arena",title:"Arena",city:"Zagreb",address:"Test 1"}]}});
  };
  const page=()=>forPage("/vijesti/vijest/",get);
  const first=await page();
  assert.equal(first.lead.title,"Rezultat");
  assert.equal(first.courts[0].city,"Zagreb");
  results=[{...example,title:"Novi rezultat"},{...example,_id:"drafts.abc",slug:"skica"}];
  assert.equal((await page()).articles.length,1);
  assert.equal((await page()).lead.title,"Novi rezultat");
  results=[];
  assert.equal((await page()).articles.length,0);
  assert.equal(calls,4);
  await assert.rejects(forPage("/",async()=>new Response("",{status:503})),/Sanity HTTP 503/);
});

test("Vodič, nova adresa, oznaka Istaknuto, galerija i sigurne poveznice",()=>{
  const edited={...example,slug:"stariji",publishedAt:"2024-01-01T10:00:00Z",tags:["Istaknuto"],
    photoGalleryUrl:"javascript:alert(1)",gallery:[cover],sources:[{url:"data:invalid"},{url:"https://example.org/",label:"Izvor"}]};
  const data=edition([example,edited,{...example,slug:guideSlug},{...example,slug:"pravila-squasha"},
    {...example,slug:"../privatno"},{...example,_id:"versions.abc.xyz",slug:"verzija"}]);
  assert.equal(data.articles.length,2);
  assert.equal(data.lead.slug,"vijest");
  const older=data.articles[1];
  assert.equal(data.guide.slug,guideSlug);
  assert.equal(older.gallery,undefined);
  assert.equal(older.sources.length,1);
  assert.equal(older.galleryPhotos[0].ref,cover.ref);
});

test("Naslovnica iz Quita prati Sanity bez promjene drugih članaka i galerija",()=>{
  const mainImage={ref:portfolio.franka,credit:"Franka Vidović / HRT"};
  const slug="franka-vidovic-quito-2026";
  const article=edition([{...example,slug,mainImage,gallery:[mainImage]}]).lead;
  assert.equal(article.photo.ref,mainImage.ref);
  assert.equal(article.photo.previewOnly,false);
  assert.equal(article.galleryPhotos[0].previewOnly,true);
  assert.equal(asPhoto(mainImage,"drugi-clanak").previewOnly,true);
  assert.equal(asPhoto({ref:portfolio.luksemburg},slug).previewOnly,true);
  assert.equal(edition([{...example,slug,mainImage:cover}]).lead.photo.ref,cover.ref);
});

test("Naslovna slika, izrez i nova slika u Sanityju",()=>{
  const p=asPhoto({...cover,crop:{top:0.1,bottom:0.1},hotspot:{x:.5,y:.25}});
  assert.equal(p.height,720);
  assert.match(p.src,/^https:\/\/cdn\.sanity\.io\/images\/lcj9mo6y\/production\/abc123-1400x900\.webp/);
  assert.match(p.src,/rect=0,90,1400,720/);
  assert.equal(p.focusY,25);
  assert.equal(asPhoto({ref:"javascript:alert(1)"}),undefined);
  assert.notEqual(p.src,asPhoto({ref:"image-abc456-1200x900-jpg"}).src);
});

import {calendarForDay, upcomingDomestic} from "../src/calendar.js";
test("CMS kalendar odvaja arhivu, otkazane i inozemne termine",async()=>{
  const base={title:"Kup",city:"Zagreb",group:"turniri",category:"Kup",startDate:"2027-01-02"};
  const events=[base,{...base,abroad:true},{...base,cancelled:true},{...base,group:"masters"},
    {...base,startDate:"2027-01-01"},{...base,endDate:"2026-12-30"}];
  const page=await forPage("/kalendar/",async()=>Response.json({result:{events}}));
  const groups=calendarForDay(base.startDate,page.events);
  assert.equal(groups[0].past.length,1);
  assert.equal(groups[0].events.length,3);
  assert.equal(groups[2].events.length,1);
  assert.deepEqual(upcomingDomestic(new Date("2027-01-02T10:00Z"),page.events).map(e=>e.to),[base.startDate]);
  assert.equal(calendarForDay(base.startDate,[])[0].events.length,0);
});
