import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { sources, syncSource } from "./sync.mjs";
import { projectRoot } from "../editor/build.mjs";
import { readEvents, saveEvents } from "../editor/tournaments.mjs";
import { createStore } from "../editor/store.mjs";
import { localTournaments } from "../src/feed-schema.js";
import { tournamentPeriod } from "../src/tournament-dates.js";
import { upcomingDomestic } from "../src/calendar.js";

test("Naslovnica iznova bira tri najbliža domaća termina po zagrebačkom vremenu", () => {
  const events = [
    {from:"2027-01-30"}, {from:"2027-01-21",to:"2027-01-26"},
    {from:"2027-01-24",cancelled:true}, {from:"2027-01-25"},
    {from:"2027-01-23"}, {from:"2027-01-27"}, {from:"2027-01-01"},
  ];
  const dates = iso => upcomingDomestic(new Date(iso),events).map(event => event.from);
  assert.deepEqual(dates("2027-01-23T22:59:59Z"),["2027-01-23","2027-01-25","2027-01-27"]);
  assert.deepEqual(dates("2027-01-23T23:00:00Z"),["2027-01-25","2027-01-27","2027-01-30"]);
  assert.deepEqual(dates("2027-01-30T12:00:00Z"),["2027-01-30"]);
  assert.deepEqual(dates("2027-01-30T23:00:00Z"),[]);
  assert.deepEqual(upcomingDomestic(new Date("2027-06-05T22:00:00Z"),[{from:"2027-06-05"}]),[]);
});

async function sandbox(t) {
  const parent = resolve(projectRoot, ".astro");
  await mkdir(parent, {recursive:true});
  const root = await mkdtemp(join(parent, "provjera-"));
  t.after(async () => {
    if (dirname(root) === parent) await rm(root,{recursive:true,force:true,maxRetries:3});
  });
  return root;
}

test("Nepotpuna PSA ljestvica i nestanak turnira čuvaju zadnje valjane podatke", async t => {
  const directory = await sandbox(t);
  for (const source of sources.slice(0,2)) {
    const path = join(directory,source.file);
    const raw = await readFile(join(projectRoot,"src/content",source.file),"utf8");
    await writeFile(path,raw);
    const data = JSON.parse(raw);
    const now = new Date(data.date + "T12:00:00Z");
    let requested = false;
    const broken = {...source,fetch:async () => {
      requested = true;
      return data.men ? {...data,men:data.men.slice(1)} : {...data,tournaments:data.tournaments.slice(1)};
    }};
    await syncSource(broken,{directory,now,ifDue:true});
    assert.equal(requested,false);
    await assert.rejects(syncSource(broken,{directory,now}));
    assert.equal(requested,true);
    assert.equal(await readFile(path,"utf8"),raw);
  }
});

const event = {name:"Probni višednevni turnir",city:"Zagreb",type:"Seniori",tentative:false,from:"2030-12-30",to:"2031-01-02"};
test("Jednodnevni turnir i prijelaz godine", () => {
  const one = localTournaments.parse([{...event,to:undefined}])[0];
  assert.equal(one.to,one.from);
  assert.equal(localTournaments.safeParse([{...event,to:"2030-12-29"}]).success,false);
  assert.equal(localTournaments.safeParse([{...event,to:"2031-02-29"}]).success,false);
  assert.match(tournamentPeriod(event.from,event.to).full,/2030.*2031/);
});

test("Urednik sprema skicu i gradi izdanje s višednevnim turnirom u izdvojenoj kopiji", async t => {
  const root = await sandbox(t);
  for (const item of ["src","public","scripts","astro.config.mjs","package.json"]) {
    await cp(join(projectRoot,item),join(root,item),{recursive:true});
  }
  const store = createStore({root});
  const {revision,articles:[original]} = await store.current();
  const key = original.slug;
  const article = {...original,title:"Provjera uredničke skice"};
  await store.change("draft",{key,article,revision});
  const state = await store.current();
  assert.equal(state.drafts[key].title,article.title);
  assert.equal(state.articles[0].title,original.title);
  assert.ok(state.versions.some(v=>v.article.title===original.title));
  await assert.rejects(store.change("apply",{key,article,revision}), {status:409});
  const request = {revision:(await readEvents(root)).revision,index:-1,event};
  await assert.rejects(saveEvents(root,{...request,event:{...event,to:"2030-12-29"}}),{status:400});
  const saved = await saveEvents(root,request);
  assert.ok(saved.local.some(row=>row.from===event.from && row.to===event.to));
  const html = await readFile(join(root,"dist/kalendar/index.html"),"utf8");
  assert.ok(html.includes(event.name) && html.includes(event.from) && html.includes(event.to));
  assert.ok(html.includes("noindex, nofollow"));
  await assert.rejects(saveEvents(root,request),{status:409});
  await assert.rejects(saveEvents(root,{...request,revision:saved.revision}),{status:400});
});
