import test from "node:test";
import assert from "node:assert/strict";
import {createPublishedCache} from "../src/published-cache.js";
import {leagueConfig,leagueOrigin} from "../src/league-config.js";
import {forPage} from "../src/sanity.js";
import {standings} from "../src/league.js";
import {adminStandings} from "../src/league-admin/standings.ts";

test("Preview is isolated and defaults to test",()=>{
  assert.equal(leagueOrigin,leagueConfig(false).leagueOrigin);
  assert.notEqual(leagueOrigin,leagueConfig(true).leagueOrigin);
  assert.notEqual(leagueConfig().publicKey,leagueConfig(true).publicKey);
});
test("Only transient errors can reuse recent public data",async()=>{
  let t=0;
  const get=createPublishedCache(()=>t);
  const fail=async()=>{throw Error("Sanity HTTP 503")};
  const value=await get("a",async()=>({news:[1]}));
  value.news.pop();
  assert.deepEqual((await get("a",fail)).news,[1]);
  await assert.rejects(get("b",fail));
  t=61000;
  assert.deepEqual((await get("a",fail)).news,[1]);
  await assert.rejects(get("a",async()=>{throw Error("Sanity HTTP 403")}));
  t=300000;
  await assert.rejects(get("a",fail));
});
test("League stories omit article bodies",async()=>{
  const result=await forPage("/lige/zavrtnica/",async url=>{
    assert.doesNotMatch(url.searchParams.get("query"),/body|gallery/);
    return Response.json({result:{news:[{title:"Liga",tags:["Test A"],slug:"liga",_createdAt:"2026-11-01"}]}});
  });
  assert.ok(result.articles[0].tags.includes("Test A"));
});
test("Admin and public points agree for both orientations and unplayed fixtures",()=>{
  const players=[{id:1,name:"B"},{id:2,name:"A"}];
  const entries=players.map(p=>({month_id:1,player_id:p.id}));
  for(const sets of [[],[[11,5],[11,8]],[[7,11],[11,8],[9,11]],[[1,11],[2,11]]]){
    const games=[{month_id:1,a:1,b:2,sets}];
    const visible=standings([{id:1,month:"2026-12-01",league:1}],entries,players,games);
    const fields=({id,points,played,wins,setsWon,setsLost,pointsWon,pointsLost})=>[id,points,played,wins,setsWon,setsLost,pointsWon,pointsLost];
    assert.deepEqual(adminStandings([{id:1,month:"2026-12-01",league:1}],players,entries,games).groups.get(1).map(fields),visible.groups[0].rows.map(fields));
  }
});

import {compareRows} from "../src/scoring.js";
test("Points, match difference, sets and points difference break ties in order",()=>{
  const base={points:4,played:2,wins:1,setsWon:3,setsLost:3,pointsWon:55,pointsLost:55};
  for (const field of ["points","wins","setsWon","pointsWon"]) {
    assert.ok(compareRows({...base,[field]:base[field]+1},base)<0);
  }
  assert.equal(compareRows(base,{...base}),0);
});

import {collectPages} from "../src/league-data.js";
test("Both data clients collect every page and reject partial errors",async()=>{
  const data=Array.from({length:1001},(_,i)=>i);
  assert.deepEqual(await collectPages(async(offset,size)=>data.slice(offset,offset+size)),data);
  await assert.rejects(collectPages(async offset=>offset?null:data.slice(0,500)));
});
