import type {Player,Entry,Match} from "./models";
import {emptyStats,record,compareRows} from "../scoring.js";

export function monthlyStandings(id:number,players:Player[],entries:Entry[],matches:Match[]){
  const roster=new Set(entries.filter(e=>e.month_id===id).map(e=>e.player_id));
  const games=matches.filter(g=>g.month_id===id && g.sets.length && roster.has(g.a) && roster.has(g.b));
  return players.filter(p=>roster.has(p.id)).map(p=>{
    const stats=emptyStats();
    let points=0;
    for(const g of games) if(g.a===p.id || g.b===p.id) points+=record(stats,g,p.id);
    return {...p,...stats,points,sw:stats.setsWon,sl:stats.setsLost,pw:stats.pointsWon,pl:stats.pointsLost};
  }).sort((a,b)=>compareRows(a,b)||a.name.localeCompare(b.name,"hr"));
}
