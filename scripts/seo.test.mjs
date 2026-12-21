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
test("Profili i poveznice u navigaciji",()=>{
  const p={name:"Igrač",type:"igraci"};
  const url=new URL("https://squash.place/igraci/primjer/");
  assert.equal(profileEntity(p,url.href)["@type"],"Person");
  assert.equal(profileEntity({...p,type:"klubovi"},url.href)["@type"],"SportsOrganization");
  assert.equal(itemList([p]).numberOfItems,1);
  assert.deepEqual(breadcrumbs(url,p.name,null,p).itemListElement.map(i=>i.item),[url.origin+"/",url.origin+"/profili/",url.href]);
});
