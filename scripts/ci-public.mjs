import assert from "node:assert/strict";
import {calendarEvents,eventsQuery,published} from "../src/sanity.js";
import {calendarForDay,upcomingDomestic} from "../src/calendar.js";
import {chromium} from "playwright";

const site = process.argv[2];
const prod = site === "https://squash.place";
assert.ok(prod || site === "https://squash-place.squashcroatia.workers.dev" || site === "http://127.0.0.1:8787");
const league = prod ? "https://liga.squash.place/" : site + "/lige/zavrtnica/";
if (prod) {
  for (const [path, destination] of [["/lige/zavrtnica/", ""], ["/admin/", "admin/"], ["/lige/zavrtnica/admin/", "admin/"], ["/?view=Sezona","?prikaz=sezona"]]) {
    const response = await fetch(site + path, {redirect:"manual",signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,302);
    assert.equal(response.headers.get("location"), league + destination);
  }
}
const browser = await chromium.launch({channel:"chrome"});
try {
  const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:375,height:812},serviceWorkers:"block"});
  await plain.route("**/*",route=>["document","stylesheet"].includes(route.request().resourceType()) && new URL(route.request().url()).origin===site ? route.continue() : route.abort());
  const feed=await (await fetch(site+"/rss.xml")).text();
  const first=feed.match(/<guid>.*?(\/vijesti\/[^/]+\/)<\/guid>/)?.[1];
  assert.ok(first);
  for(const path of ["/",first,"/za-pocetnike/","/kontakt/","/squash/zagreb/","/kalendar/"]){
    assert.equal((await plain.goto(site+path)).status(),200,path);
    assert.ok(await plain.locator(path==="/"?"#rubrike":"h1").first().isVisible(),path);
    assert.ok((await plain.locator("main").innerText()).length>120,path);
  }
  await plain.close();
  console.log("Bez JavaScripta OK",first);
  const page = await browser.newPage({viewport:{width:375,height:812},serviceWorkers:"block"});
  const errors = [];
  page.on("pageerror", e=>errors.push(e.message));
  const origins = new Set([site,new URL(league).origin]);
  await page.route("**/*",route=>{
    const r=route.request();
    return r.method()==="GET" && origins.has(new URL(r.url()).origin) ? route.continue() : route.abort();
  });
  async function visit(url) {
    const response = await page.goto(url,{waitUntil:"domcontentloaded"});
    assert.equal(response.status(),200,url);
    assert.equal(page.url(),url);
    assert.ok(await page.locator("h1").count(),url);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),url);
  }
  await visit(site+"/");
  if (prod) {
    // All third-party requests are intercepted above, including the GTM loader.
    await page.locator("#cookie-choice").waitFor();
    const tags=page.locator('script[src*="googletagmanager.com"]');
    assert.equal(await tags.count(),0);
    await page.locator('[data-choice="no"]').click();
    await page.reload();
    assert.equal(await tags.count(),0);
    assert.ok(await page.locator("#cookie-choice").isHidden());
    await page.locator("#cookie-settings").click();
    await page.locator('[data-choice="yes"]').click();
    assert.equal(await tags.count(),1);
    assert.equal(await tags.getAttribute("src"),"https://www.googletagmanager.com/gtm.js?id=GTM-TH8VZX2N");
    for (const path of ["/kontakt/","/pretraga/","/lige/","/?q=test"]) {
      await visit(site+path);
      assert.equal(await tags.count(),0,path);
    }
    await visit(site+"/");
    await tags.waitFor({state:"attached"});
    await page.evaluate(()=>{ document.cookie="_ga=fixture; Path=/; Secure"; });
    await page.locator("#cookie-settings").click();
    await Promise.all([
      page.waitForEvent("load"),
      page.locator('[data-choice="no"]').click()
    ]);
    assert.equal(await tags.count(),0);
    assert.ok(!(await page.context().cookies()).some(c=>c.name==="_ga"));
    console.log("Privola, izuzeća i povlačenje OK");
  } else {
    assert.equal(await page.locator('script[src*="googletagmanager.com"]').count(),0);
    assert.ok(await page.locator("#cookie-choice").isHidden());
  }
  assert.equal(await page.locator("main #turniri").innerText(),"Događanja u Hrvatskoj");
  const preview=await page.locator('main [aria-labelledby="turniri"] .event').evaluateAll(links=>
    links.map(link=>[link.dataset.from,link.querySelector("h3").textContent]));
  const events=calendarEvents(await published(eventsQuery));
  console.log("Sanity kalendar",events.length);
  assert.deepEqual(preview,upcomingDomestic(new Date(),events).map(event=>[event.from,event.name]),"Događanja na naslovnici");
  console.log("Događanja na naslovnici",JSON.stringify(preview));
  const menu=page.locator(".nav-toggle");
  assert.ok(await menu.isVisible());
  assert.ok(!await page.locator("#rubrike").isVisible());
  await menu.click();
  await page.locator("#rubrike").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#rubrike").waitFor({state:"hidden"});
  await page.evaluate(()=>document.fonts.ready);
  const fonts=await page.evaluate(()=>performance.getEntriesByType("resource")
    .filter(r=>r.name.includes(".woff2")).map(r=>new URL(r.name).pathname));
  assert.ok(fonts.some(f=>f.includes("inter-central")),fonts.join(", "));
  await visit(site+"/vijesti/");
  await visit(site+"/kalendar/");
  for (const group of calendarForDay(undefined,events)) {
    const actual=await page.locator('section[aria-labelledby="'+group.id+'"] li[data-from]').evaluateAll(items=>
      items.map(item=>[item.dataset.from,item.dataset.to,item.querySelector("h3").textContent.replace(" ↗","").trim()]));
    assert.deepEqual(actual,[...group.events,...(group.past??[])].map(e=>[e.from,e.to,e.name]),group.id);
  }
  assert.equal(await page.locator('main #zavrtnica,main a[href="#zavrtnica"]').count(),0);
  assert.ok(!(await page.locator("main").innerText()).includes("Liga Zavrtnica"));
  await menu.click();
  const guide=page.locator("#rubrike details").filter({hasText:"Squash vodič"});
  await guide.locator("summary").click();
  assert.deepEqual(await guide.locator("a").allTextContents(),["Squash za početnike","Loptice za squash","Kako je nastao squash"]);
  const balls=guide.getByRole("link",{name:"Loptice za squash",exact:true});
  assert.equal(await balls.getAttribute("href"),"/vijesti/loptice-za-squash/");
  const history=guide.getByRole("link",{name:"Kako je nastao squash"});
  assert.equal(await history.getAttribute("href"),"/vijesti/kako-je-nastao-squash/");
  await history.click();
  await page.waitForURL(site+"/vijesti/kako-je-nastao-squash/");
  assert.match(await page.locator("main h1").innerText(),/Od zatvorskih zidova do Olimpijskih igara/);
  await visit(site+"/za-pocetnike/");
  await page.locator('label[for="servis-left"]').click();
  assert.ok(await page.locator("#servis-left").isChecked());
  assert.equal(await page.locator('#rubrike a[href="/za-pocetnike/"]').count(),1);
  assert.equal(await page.locator('a[href="/squash/"],a[href="/za-klubove/"]').count(),0);
  await visit(site+"/kontakt/");
  assert.ok(await page.locator('main a[href="mailto:contact@squash.place"]').isVisible());
  await visit(site+"/hrvatska/squash-tereni/");
  assert.ok(await page.locator('.places a[href="/squash/zagreb/"]').count());
  await visit(site+"/squash/rijeka/");
  await page.locator("#map-toggle").click();
  await page.locator("#court-map.leaflet-container").waitFor({timeout:10000});
  assert.ok(await page.locator('[data-city="Kostrena"] .court-links .button').count());
  await visit(site+"/squash/zagreb/");
  await page.locator("#court-search").fill("Zavrtnica");
  assert.equal(await page.locator("[data-court]:visible").count(),1);
  await visit(league);
  const player=await page.locator('a[href*="igrac="]').first().getAttribute("href");
  const profile=new URL(player,league);
  assert.equal(profile.origin,new URL(league).origin);
  await page.locator("details.scores summary").first().click();
  assert.ok(await page.locator("details.scores[open]").count());
  await visit(profile.href);
  assert.match(await page.locator("body").innerText(),/Statistika po sezoni i ligi/);
  for(const view of ["poredak","sezona","statistika","rezultati","pravila"]){
    await visit(league+"?prikaz="+view);
    if(view==="rezultati" || view==="pravila") continue;
    const rates=await page.locator(".rate").allTextContents();
    assert.ok(rates.length && rates.length%3===0,view);
    for(const text of rates) assert.match(text,view==="statistika"?/^(\d+ %|–)$/:/^\([+-]?\d+\)$/);
  }
  assert.deepEqual(errors,[]);
  console.log("OK · portal, mobilni prikaz, liga, profil, rezultati, pravila, razlike i postoci");
} finally { await browser.close(); }
