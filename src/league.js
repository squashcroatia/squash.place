// Public, read-only client. Never use a privileged key or forward a user session.
import {collectPages} from "./league-data.js";
import { api, publicKey } from "./league-config.js";
import { hub } from "./domains.js";
export { hub };
import {season,coefficients,score,record,emptyStats} from "./scoring.js";
export {season,coefficients,score};
export const period = date => new Intl.DateTimeFormat("hr-HR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(date));
export const day = date => date ? new Date(date).toLocaleDateString("hr-HR",{timeZone:"Europe/Zagreb"}) : "";
export const profile = id => hub+"?igrac="+id;
export function movement(group, groups, player) {
  const adjacent = offset => groups.some(g=>g.month===group.month && g.league===group.league+offset);
  if (!group.rows.some(p=>p.points>0)) return "";
  if (adjacent(1) && (player.place>group.rows.length-2 || player.points===0)) return "down";
  if (adjacent(-1) && player.place<=2 && player.points>0) return "up";
  return "";
}

export const percent=(won,total)=>total?Math.round(100*won/total)+" %":"–";
export function difference(won,lost) {
  const delta=won-lost;
  return `(${delta>0?"+":""}${delta})`;
}

export function playerStats(data,id,now=new Date()){
  const current=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Zagreb",year:"numeric",month:"2-digit"}).format(now);
  const history=data.recent.filter(g=>g.a===id||g.b===id).map(g=>g.a===id?g:{
    ...g,a:g.b,b:g.a,left:g.right,right:g.left,sets:g.sets.map(([x,y])=>[y,x])
  });
  const opponents=data.table.filter(p=>p.id!==id).sort((a,b)=>a.name.localeCompare(b.name,"hr"));
  const meetings=new Map();
  const byLeague=new Map();
  for(const g of history){
    if(!meetings.has(g.b)) meetings.set(g.b,{...emptyStats(),games:[]});
    if(!byLeague.has(g.league)) byLeague.set(g.league,emptyStats());
    const pair=meetings.get(g.b);
    pair.games.push(g);
    record(pair,g,id);
    record(byLeague.get(g.league),g,id);
  }
  const groups=data.groups.filter(g=>g.rows.some(p=>p.id===id));
  const pending=groups.filter(g=>g.month.slice(0,7)===current).map(g=>{
    const played=new Set(history.filter(m=>m.month_id===g.id).map(m=>m.b));
    const roster=new Set(g.rows.map(p=>p.id));
    return {...g,remaining:opponents.filter(p=>roster.has(p.id)&&!played.has(p.id))};
  });
  return {history,opponents,meetings,pending,byLeague:[...byLeague].sort(([a],[b])=>a-b)};
}

import {standings} from "./standings.js";
export {standings};

let saved;
export async function getLeague(){
  if(!import.meta.env?.PORTAL_LIVE) return null;
  if(saved?.expires>Date.now())return saved.data;
  async function read(path){
    return collectPages(async(offset,limit)=>{
      const r=await fetch(api+path+"&limit="+limit+"&offset="+offset,{headers:{apikey:publicKey},signal:AbortSignal.timeout(6000)});
      if(!r.ok) throw Error("Supabase "+r.status);
      return r.json();
    });
  }
  try{
    const months=await read("months?select=id,month,league,season_approved&published=eq.true&season=in.("+season+",2026/27)&order=month.desc,league.asc");
    if(!months.length)return null;
    const ids="&month_id=in.("+months.map(m=>m.id).join(",")+")";
    const [entries,players,games]=await Promise.all([
      read("entries?select=month_id,player_id&order=month_id,player_id"+ids),
      read("players?select=id,name&order=id"),
      read("matches?select=id,month_id,a,b,played_on,starts_at,court,sets&order=id"+ids),
    ]);
    const data=standings(months,entries,players,games);
    saved={data,expires:Date.now()+30000};
    return data;
  }catch(e){console.warn("Liga Zavrtnica",e.message);return null;}
}
