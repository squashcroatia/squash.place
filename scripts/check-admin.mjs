import {localWorker} from "./local-worker.mjs";
import { chromium } from "playwright";
import { checkAdminResponse } from "./admin-response.mjs";
import assert from "node:assert/strict";
import { leagueConfig } from "../src/league-config.js";

const origin=new URL(process.argv[2] || "http://localhost:8787").origin;
const production=origin==="https://liga.squash.place";
const {leagueOrigin:database}=leagueConfig(production);
const splitStage=origin==="https://squash-liga-staging.squashcroatia.workers.dev";
assert.ok(!splitStage || (process.argv.includes("--built") && process.argv.includes("--split")));
assert.ok(splitStage || production || /^https:\/\/(?:[a-z0-9-]+-)?squash-place\.squashcroatia\.workers\.dev$/.test(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
const browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage({serviceWorkers:"block", viewport:{width:375,height:812}});
page.setDefaultTimeout(7500);
const builtDir=splitStage?"split-dist/liga-staging":process.argv.includes("--split")?"split-dist/liga-production":production?"production-dist":"worker-dist";
const local = process.argv.includes("--built") ? localWorker(builtDir+"/server") : null;
const failures=[],writes=[],reads=[];
const tables={
  players:[{id:1,name:"Ana Test"},{id:2,name:"Ivan Test"}],
  entries:[{month_id:1,player_id:1},{month_id:1,player_id:2}],
  months:[{id:1,month:"2026-12-01",league:1,season:"2026/2027",published:true,season_approved:false}],
  matches:[],player_contacts:[]
};
let admin=false;
page.on("pageerror",error=>failures.push(error.message));
page.on("console",msg=>{if(msg.type()==="error")failures.push(msg.text().slice(0,200))});
// Only fetch the test page and its static resources. No real API requests, including authentication.
await page.route("**/*",async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
  if(url.origin===origin && method==="GET") {
    if(!local)return route.continue();
    if(path===(production||splitStage?"/admin/":"/lige/zavrtnica/admin/")){
      const res=await local.dispatchFetch(url.href);
      return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
    }
    if(!/^\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:js|css|woff2|svg|webp|png)$/.test(path))return route.abort();
    return route.fulfill({path:(builtDir+"/client")+path});
  }
  const ok=json=>route.fulfill({json,headers:{"access-control-allow-origin":origin}});
  if(url.origin===database){
    if(path==="/auth/v1/token")return ok({access_token:"test.session.only",token_type:"bearer",expires_in:3600,refresh_token:"fixture",user:{id:"test-user"}});
    if(path==="/auth/v1/logout")return ok({});
    if(path==="/rest/v1/rpc/is_admin")return ok(admin);
    const table=path.split("/").pop();
    if(Object.hasOwn(tables,table)&&method==="GET"){reads.push(table);return ok(tables[table])}
    if(table==="months"&&admin&&method==="POST"){
      const month={id:2,...req.postDataJSON()};
      tables.months.unshift(month);
      return ok({id:month.id});
    }
    if(table==="matches"&&admin){
      writes.push(method);
      if(method==="POST")tables.matches=[{id:10,...req.postDataJSON()}];
      if(method==="PATCH")Object.assign(tables.matches[0],req.postDataJSON());
      if(method==="DELETE")tables.matches=[];
      return ok({id:10});
    }
  }
  failures.push(method+" "+path);
  return route.abort();
});
const button=name=>page.getByRole("button",{name,exact:true});
const login=async()=>{
  await page.getByLabel("E-pošta").fill("test@example.invalid");
  await page.getByLabel("Lozinka").fill("simulated-login-only");
  await button("Prijavi se").click();
};
const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Preširok prikaz na mobitelu");
try {
  const response=await page.goto(origin+(production||splitStage?"/admin/":"/lige/zavrtnica/admin/"));
  assert.equal(response.status(),200);
  // Playwright joins repeated headers (e.g. Server-Timing) with newlines.
  // Read only the fields under test without re-parsing unrelated values.
  const headers=response.headers();
  checkAdminResponse({get: name => headers[name.toLowerCase()] ?? null}, await response.text(),production);
  const password=page.getByLabel("Lozinka",{exact:true});
  await password.waitFor();
  assert.equal(await password.getAttribute("type"),"password");
  await password.fill("fixture-only");
  await button("Prikaži lozinku").click();
  assert.equal(await password.getAttribute("type"),"text");
  assert.equal(await password.inputValue(),"fixture-only");
  await button("Sakrij lozinku").press("Space");
  assert.equal(await password.getAttribute("type"),"password");
  await fits();
  await button("Prikaži lozinku").click();
  await login();
  await page.getByText("Ovaj račun nema administratorska prava.").waitFor();
  assert.deepEqual(reads,[]);
  await button("Odjavi se").click();
  assert.equal(await password.getAttribute("type"),"password");
  admin=true;
  await login();
  if(!production)await button("Otvori administraciju testne lige").click();
  await page.locator(".score-picker").waitFor();
  await button("Lige i sastavi").click();
  await page.getByText("Nova mjesečna liga",{exact:true}).waitFor();
  await fits();
  await button("Svi igrači").click();
  const search=page.getByRole("searchbox");
  await search.fill("ivan");
  assert.equal(await page.locator(".directory-list tbody tr").count(),1);
  await search.clear();
  await fits();
  await page.getByText("Ana Test",{exact:true}).first().waitFor();
  await button("Pregledi").click();
  await button("Unos rezultata").click();
  await page.locator(".score-picker select").first().selectOption("1");
  await page.locator(".score-picker select").last().selectOption("2");
  const score=page.locator(".score-form input[type=number]");
  const save=button("Spremi rezultat");
  await score.nth(0).fill("11");await score.nth(1).fill("6");
  await save.click();
  await page.getByText("Unesi završen meč na dva dobivena seta.").waitFor();
  assert.deepEqual(writes,[]);
  await score.nth(2).fill("11");await score.nth(3).fill("8");
  await save.click();
  await button("Uredi rezultat").waitFor();
  await page.locator(".match-list summary").click();
  for (const width of [320,375,1050,1440]) {
    await page.setViewportSize({width,height:812});
    await fits();
    assert.ok(await page.locator(".match-actions").evaluate(el=>el.scrollWidth<=el.clientWidth));
  }
  await page.setViewportSize({width:375,height:812});
  await button("+ Novi meč").click();
  assert.equal(await score.count(),0);
  assert.deepEqual(tables.matches[0].sets,[[11,6],[11,8]]);
  await fits();
  await button("Uredi rezultat").click();
  await score.nth(3).fill("9");await save.click();
  await page.getByText("11:6, 11:9",{exact:true}).waitFor();
  const [file]=await Promise.all([page.waitForEvent("download"),button("Izvezi rezultate (.xlsx)").click()]);
  assert.match(file.suggestedFilename(),/\.xlsx$/);
  assert.equal(await file.failure(),null);
  await file.delete();
  page.once("dialog",d=>d.accept());
  await button("Izbriši meč").click();
  await button("Izbriši meč").waitFor({state:"detached"});
  assert.deepEqual(writes,["POST","PATCH","DELETE"]);
  await button("Lige i sastavi").click();
  await page.locator("input[name=month]").fill("2027-01");
  await button("Kreiraj skicu lige").click();
  await button("Objavi ligu").waitFor();
  assert.equal(tables.months[0].published,false);
  assert.equal(tables.months[0].month,"2027-01-01");
  await button("Odjavi se").click();
  await button("Prijavi se").waitFor();
  // Backdate only the local test clock. Focus must not revive an expired session.
  for (const [age,inactive] of [[31,31],[481,1]]) {
    await login();
    if(!production)await button("Otvori administraciju testne lige").click();
    await button("Odjavi se").waitFor();
    await page.evaluate(([age,inactive])=>{
      const now=Date.now();
      sessionStorage.setItem("zavrtnica-admin-clock-v1",JSON.stringify([now-age*60000,now-inactive*60000]));
      window.dispatchEvent(new Event("focus"));
    },[age,inactive]);
    await button("Prijavi se").waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("zavrtnica-admin-clock-v1")),null);
  }
  console.log("OK session expiry: 30 minutes idle and 8 hours absolute");
  assert.deepEqual(failures,[]);
  console.log("OK · prijava, ovlasti, sastavi, igrači, pregledi, provjera setova, unos, izmjena, brisanje, odjava · simulirana baza");
} catch(e) {
  console.error(failures,(await page.locator("body").innerText()).slice(0,480));
  throw e;
} finally { await browser.close(); await local?.dispose() }
