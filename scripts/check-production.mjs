import {Miniflare} from "miniflare";
import {checkAdminResponse} from "./admin-response.mjs";
import workerd from "workerd";
import assert from "node:assert/strict";
import fs from 'node:fs';
const root='production-dist/server';
const config=JSON.parse(fs.readFileSync(root+'/wrangler.json','utf8'));
const modules=Object.fromEntries(fs.readdirSync(root,{recursive:true})
  .filter(x=>x.endsWith('.mjs'))
  .map(path=>[path.replaceAll('\\','/'),{type:"esm",contents:fs.readFileSync(root+'/'+path,'utf8')}]));
const compatibilityDate=[config.compatibility_date,workerd.compatibilityDate].sort()[0];
console.log("Lokalni workerd",compatibilityDate,"· Cloudflare",config.compatibility_date);
const mf=new Miniflare({workers:[{config:{
  name:config.name,compatibilityDate,compatibilityFlags:config.compatibility_flags,
  manifest:{mainModule:config.main,modules}
}}]});

// Both hostnames are simulated inside workerd. Only the portal's normal
// read-only data requests to Sanity and Supabase leave the simulator.
const portal="https://squash.place",league="https://liga.squash.place";
async function get(url,location) {
  const res=await mf.dispatchFetch(url,{redirect:"manual"});
  assert.equal(res.status,location?302:200,url);
  if(location) assert.equal(res.headers.get("location"),location);
  const html=await res.text();
  if (!location) {
    if (url === league+"/admin/") checkAdminResponse(res.headers,html);
    else assert.doesNotMatch(res.headers.get("cache-control") ?? "", /no-transform/i, url);
  }
  assert.ok(!html.includes("squashcroatia.workers.dev"),url);
  return html;
}
function checkRatios(html,stats=false) {
  const ratios=[...html.matchAll(/(\d+):(\d+)<span class="rate"[^>]*>([^<]+)<\/span>/g)];
  assert.ok(ratios.length>0 && ratios.length%3===0);
  for(const [,left,right,label] of ratios) {
    const won=Number(left),lost=Number(right),total=won+lost;
    const percentage=total ? Math.round(100*won/total)+" %" : "–";
    const delta="("+(won>lost?"+":"")+(won-lost)+")";
    assert.equal(label,stats?percentage:delta);
  }
}
try{
  const home=await get(portal+"/");
  assert.ok(home.includes("max-image-preview:large") && !home.includes("/igraci/"));
  const map=await get(portal+"/sitemap.xml");
  assert.ok(map.includes("xmlns:news=") && !map.includes("/admin/"));
  assert.ok(!map.includes("/igraci/"));
  assert.ok(map.includes("<image:loc>https://cdn.sanity.io/") && !map.includes("drafts."));
  const rss=await get(portal+"/rss.xml");
  assert.ok(rss.includes("<item>") && !/vodic-|squash-za-pocetnike|drafts\./.test(rss));
  const search=await get(portal+"/pretraga.json");
  assert.ok(!search.includes("/igraci/"));
  const directory=await get(portal+"/hrvatska/squash-tereni/");
  for(const path of ["/squash/zagreb/","/squash/rijeka/","/squash/cakovec/"]){
    assert.ok(directory.includes('href="'+path+'"') && search.includes(path) && map.includes(portal+path),path);
    const html=await get(portal+path);
    assert.ok(html.includes('rel="canonical" href="'+portal+path+'"') && html.includes(portal+path+"#"),path);
  }
  for(const path of ["/igraci/franka-vidovic/","/igraci/martin-kegel"]){
    const removed=await mf.dispatchFetch(portal+path,{redirect:"manual"});
    assert.equal(removed.status,410);
    assert.match(removed.headers.get("x-robots-tag"),/noindex/);
    await removed.body?.cancel();
  }
  assert.ok(directory.includes('"@type":"SportsActivityLocation"'));
  assert.ok(home.includes('rel="canonical" href="'+portal+'/"'));
  assert.ok(home.includes('href="'+league+'/"'));
  const rootPage=await get(league+"/");
  checkRatios(rootPage);
  assert.ok(rootPage.includes('rel="canonical" href="'+league+'/"'));
  assert.ok(rootPage.includes('href="'+league+'/admin/"'));
  assert.ok(rootPage.includes('href="'+portal+'/"'));
  assert.ok(rootPage.includes("Prikaži rezultate"));
  const id=rootPage.match(/href="https:\/\/liga\.squash\.place\/\?igrac=(\d+)/)?.[1];
  assert.ok(id);
  await get(portal+"/?igrac="+id,league+"/?igrac="+id);
  assert.match(await get(league+"/?igrac="+id),/Statistika po sezoni i ligi/);
  await get(portal+"/?view=Rezultati",league+"/?prikaz=rezultati");
  await get(league+"/?view=Sezona",league+"/?prikaz=sezona");
  const seasonPage=await get(league+"/?prikaz=sezona");
  assert.match(seasonPage,/Sezonski bodovi/);
  checkRatios(seasonPage);
  checkRatios(await get(league+"/?prikaz=statistika"),true);
  await get(portal+"/lige/zavrtnica/?prikaz=statistika",league+"/?prikaz=statistika");
  await get(league+"/vijesti/",portal+"/vijesti/");
  for(const path of ["/admin","/admin/","/lige/zavrtnica/admin/"])await get(portal+path,league+"/admin/");
  assert.match(await get(league+"/admin/"),/Administracija Lige Zavrtnica/);
  console.log("OK · lokalni portal, liga, profil, sezona, administracija, stare poveznice i kanonske adrese");
}finally{await mf.dispose()}
