import sharp from "sharp";
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {localWorker} from "./local-worker.mjs";
import {checkAdminResponse} from "./admin-response.mjs";

// Never send requests outside workerd. Both builds see the same synthetic snapshot.
const fixture = `
const tables={
  players:[{id:1,name:"Ana Test"},{id:2,name:"Ivan Test"}],
  entries:[{month_id:1,player_id:1},{month_id:1,player_id:2}],
  months:[{id:1,month:"2026-12-01",league:1,season:"2026/2027",published:true}],
  matches:[{id:10,month_id:1,a:1,b:2,sets:[[11,6],[11,9]],played_on:"2026-12-12"}]
};
globalThis.fetch=async (input,opts)=>{
  const url = new URL(input.url||input);
  if((opts?.method||"GET")!=="GET") throw Error("Unexpected write");
  if(url.hostname.endsWith(".supabase.co")) return Response.json(tables[url.pathname.split("/").pop()]);
  if(url.hostname.endsWith(".api.sanity.io")) return Response.json({result:{
    events:[],media:[],courts:[],news:[{_id:"a",title:"Test squash",slug:"test-squash",tags:["Ana Test"],category:"Hrvatska",publishedAt:"2026-12-10T09:00:00Z",text:"Test."}]
  }});
  throw Error("Unexpected external request");
};`;
const portal="https://squash.place",liga="https://liga.squash.place";
const routes=[
 [portal,["/","/vijesti/","/vijesti/test-squash/","/kalendar/","/lige/","/pretraga.json","/sitemap.xml","/rss.xml","/admin/","/lige/zavrtnica/","/?igrac=1","/?view=Rezultati"]],
 [liga,["/","/?prikaz=sezona","/?prikaz=rezultati","/?prikaz=statistika","/?prikaz=pravila","/?igrac=1","/?view=Sezona","/vijesti/","/pretraga.json","/admin/"]]
];
async function render(worker,url){
  const res=await worker.dispatchFetch(url,{redirect:"manual"});
  const body=await res.text();
  assert.ok([200,302].includes(res.status),url+" "+res.status+" "+body.slice(0,200));
  if(res.status===200 && url===liga+"/admin/")checkAdminResponse(res.headers,body);
  if(url===liga+"/")assert.ok(body.includes("Ana Test"));
  if(url===liga+"/" && worker!==legacy)assert.equal(res.headers.get("x-squash-app"),"liga");
  if(url===portal+"/")assert.ok(body.includes("Test squash"));
  if(res.status===200 && [portal+"/",liga+"/",liga+"/?prikaz=rezultati"].includes(url)){
    const dir=worker===legacy?"production-dist":"split-dist/"+(url.startsWith(liga)?"liga":"portal")+"-production";
    const page=await browser.newPage({serviceWorkers:"block"});
    try {
      await page.route("**/*",route=>{
        const target=new URL(route.request().url());
        if(target.href===url)return route.fulfill({contentType:"text/html",body});
        if(target.origin===new URL(url).origin && /^\/_astro\/[\w.-]+$/.test(target.pathname))return route.fulfill({path:dir+"/client"+target.pathname});
        return route.abort();
      });
      await page.goto(url);
      await page.evaluate(()=>document.fonts.ready);
      for(const width of [390,1366]){
        await page.setViewportSize({width,height:820});
        await page.evaluate(async()=>{document.body.offsetHeight;await document.fonts.ready});
        const screenshot=await page.screenshot({fullPage:true,animations:"disabled"});
        const key=url+width;
        if(worker===legacy)baseline.set(key,screenshot);
        else {
          const [a,b]=await Promise.all([baseline.get(key),screenshot].map(png=>sharp(png).raw().toBuffer({resolveWithObject:true})));
          assert.deepEqual(a.info,b.info,key);
          // Chrome dithers gradients by one channel level between contexts.
          assert.ok(a.data.every((v,i)=>Math.abs(v-b.data[i])<=1),"Visual difference "+key);
        }
      }
    } finally {await page.close()}
  }
  return {status:res.status,redirect:res.headers.get("location"),robots:res.headers.get("x-robots-tag"),
    content:body.replaceAll(/\/_astro\/[\w.-]+/g,"/asset").replaceAll(/data-astro-cid-[a-z0-9]+/g,"data-scope")
      .replaceAll(/<style[^>]*>[\s\S]*?<\/style>/g,"").replaceAll(/<script type="module"[^>]*>[\s\S]*?<\/script>/g,"").replaceAll(/<link rel="stylesheet"[^>]*>/g,"").replaceAll(/>\s+</g,"><").replaceAll(/\s+/g," ").trim()};
}
const browser=await chromium.launch({channel:"chrome"});
const baseline=new Map();
const legacy=localWorker("production-dist/server",fixture);
try{
  for(const [host,paths] of routes){
    const worker=localWorker("split-dist/"+(host===portal?"portal":"liga")+"-production/server",fixture);
    try{
      for(const path of paths){
        const url=host+path;
        const old=await render(legacy,url),next=await render(worker,url);
        if(next.content!==old.content){
          let i=0;
          while(next.content[i]===old.content[i])i++;
          console.error(url,i,old.content.slice(i-55,i+110),next.content.slice(i-55,i+110));
          process.exitCode=1;
        }
        assert.deepEqual({...next,content:null},{...old,content:null},url);
        if(next.content===old.content)console.log("OK",url);
      }
    } finally {await worker.dispose()}
  }
} finally {await browser.close(); await legacy.dispose()}
