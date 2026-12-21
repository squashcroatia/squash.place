import test from "node:test";
import assert from "node:assert/strict";
import {standings,movement,playerStats,percent,difference} from "../src/league.js";

test("Poredak prikazuje razliku u zagradi za pozitivan, negativan i izjednačen omjer",()=>{
  assert.equal(difference(7,3),"(+4)");
  assert.equal(difference(3,7),"(-4)");
  assert.equal(difference(5,5),"(0)");
  assert.equal(difference(0,0),"(0)");
  assert.equal(difference(1045,918),"(+127)");
});

test("Profil prikazuje rezultate iz perspektive igrača i preostale protivnike u Zagrebu",()=>{
  const months=[{id:2,league:1,month:"2026-12-01"},{id:1,league:2,month:"2026-11-01"}];
  const players=[1,2,3,4].map(id=>({id,name:"Igrač "+id}));
  const entries=months.flatMap(m=>players.map(p=>({month_id:m.id,player_id:p.id})));
  const data=standings(months,entries,players,[
    {id:1,month_id:1,a:2,b:3,sets:[[11,5],[11,8]]},
    {id:2,month_id:1,a:1,b:2,sets:[[11,9],[7,11],[11,6]]},
    {id:3,month_id:2,a:2,b:1,sets:[[11,7],[11,8]]},
    {id:4,month_id:2,a:2,b:4,sets:[]}
  ]);
  const d=playerStats(data,2,new Date("2026-11-30T23:15:00Z"));
  assert.deepEqual(d.pending[0].remaining.map(p=>p.id),[3,4]);
  assert.equal(d.byLeague.length,2);
  const pair=d.meetings.get(1);
  assert.deepEqual([pair.played,pair.wins,pair.setsWon,pair.setsLost,pair.pointsWon,pair.pointsLost],[2,1,3,2,48,44]);
  assert.deepEqual(pair.games[1].sets,[[9,11],[11,7],[6,11]]);
  const p=data.table.find(p=>p.id===2);
  assert.deepEqual([p.setsWon,p.setsLost,p.pointsWon,p.pointsLost],[5,2,70,57]);
  assert.equal(percent(0,0),"–");
  assert.equal(percent(5,7),"71 %");
});

test("Pomaci ovise o susjednoj ligi, broju bodova i početku mjeseca",()=>{
  const statuses=(league,points)=>{
    const groups=[1,2,3].map(league=>({league,month:"2026-12-01",rows:points.map((points,i)=>({place:i+1,points}))}));
    groups.push({league:4,month:"2026-11-01"});
    const current=groups[league-1];
    return current.rows.map(p=>movement(current,groups,p));
  };
  assert.deepEqual(statuses(1,[8,7,5,4,2]),["","","","down","down"]);
  assert.deepEqual(statuses(2,[8,7,5,0,0,0]),["up","up","","down","down","down"]);
  assert.deepEqual(statuses(2,[8,7,5,1,0]),["up","up","","down","down"]);
  assert.deepEqual(statuses(3,[8,7,5,0,0]),["up","up","","",""]);
  assert.deepEqual(statuses(2,[0,0,0,0]),["","","",""]);
});

test("Liga Zavrtnica – bodovi, razine i dijeljena mjesta u sezoni",()=>{
  const months=[{id:10,league:1,month:"2026-12-01"},{id:9,league:2,month:"2026-11-01"}];
  const players=[1,2,3].map(id=>({id,name:"Igrač "+id}));
  const entries=months.flatMap(m=>players.map(p=>({month_id:m.id,player_id:p.id})));
  const matches=[
    {id:1,month_id:10,a:1,b:2,sets:[[11,5],[11,8]]},
    {id:2,month_id:10,a:1,b:3,sets:[[11,6],[11,9]]},
    {id:3,month_id:9,a:2,b:1,sets:[[9,11],[11,8],[9,11]]},
    {id:4,month_id:9,a:3,b:1,sets:[[11,5],[9,11],[9,11]]},
    {id:5,month_id:10,a:2,b:3,sets:[],starts_at:"2099-12-15T17:00:00Z"},
    {id:6,month_id:8,a:2,b:3,sets:[[1,11],[2,11]]}
  ];
  const d=standings(months,entries,players,matches);
  assert.deepEqual(d.table.map(p=>[p.id,p.place,p.points]),[[1,1,27.2],[2,2,4.8],[3,2,4.8]]);
  assert.equal(d.recent.length,4);
  assert.equal(d.schedule.length,1);
  assert.equal(d.groups[0].rows[1].id,3);
  assert.equal(d.groups[1].rows[0].wins,2);
});
