// Public, read-only client. Never use a privileged key or forward a user session.
import { api, publicKey } from "./league-config.js";
import { hub } from "./domains.js";
export { hub };
export const season = "2026/2027";
export const coefficients = [2,1.4,1,.7,.5];
export const period = date => new Intl.DateTimeFormat("hr-HR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(date));
export const day = date => date ? new Date(date).toLocaleDateString("hr-HR",{timeZone:"Europe/Zagreb"}) : "";
export const profile = id => hub+"?igrac="+id;
export const score = g => {
  const wins=g.sets.filter(([a,b])=>a>b).length;
  return [wins,g.sets.length-wins];
};
export function movement(group, groups, player) {
  const adjacent = offset => groups.some(g=>g.month===group.month && g.league===group.league+offset);
  if (!group.rows.some(p=>p.points>0)) return "";
  if (adjacent(1) && (player.place>group.rows.length-2 || player.points===0)) return "down";
  if (adjacent(-1) && player.place<=2 && player.points>0) return "up";
  return "";
}

const emptyStats=()=>({played:0,wins:0,setsWon:0,setsLost:0,pointsWon:0,pointsLost:0});
export const percent=(won,total)=>total?Math.round(100*won/total)+" %":"–";
export function difference(won,lost) {
  const delta=won-lost;
  return `(${delta>0?"+":""}${delta})`;
}

function record(p,g,id){
  const [a,b]=score(g);
  const [won,lost]=id===g.a?[a,b]:[b,a];
  p.played++;
  p.wins+=Number(won>lost);
  p.setsWon+=won;
  p.setsLost+=lost;
  for(const [x,y] of g.sets){
    p.pointsWon+=id===g.a?x:y;
    p.pointsLost+=id===g.a?y:x;
  }
  return won>lost?4:won?2:1;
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

export function standings(months,entries,players,games) {
  const names=new Map(players.map(p=>[p.id,p.name]));
  const totals=new Map();
  const stats=()=>({...emptyStats(),sets:0,diff:0,points:0});
  const groups=months.map(m=>{
    const rows=entries.filter(e=>e.month_id===m.id&&names.has(e.player_id))
      .map(e=>({id:e.player_id,name:names.get(e.player_id),...stats()}));
    const roster=new Map(rows.map(p=>[p.id,p]));
    const all=games.filter(g=>g.month_id===m.id&&roster.has(g.a)&&roster.has(g.b))
      .map(g=>({...g,league:m.league,month:m.month,left:names.get(g.a),right:names.get(g.b)}));
    for(const g of all.filter(g=>g.sets.length)){
      for(const id of [g.a,g.b]){
        const p=roster.get(id);
        p.points+=record(p,g,id);
        p.sets=p.setsWon-p.setsLost;
        p.diff=p.pointsWon-p.pointsLost;
      }
    }
    const weight=coefficients[m.league-1];
    if(weight) for(const p of rows){
      const t=totals.get(p.id)??{id:p.id,name:p.name,...stats()};
      for(const field of ["played","wins","sets","diff","setsWon","setsLost","pointsWon","pointsLost"]) t[field]+=p[field];
      t.points=Math.round((t.points+p.points*weight)*10)/10;
      totals.set(p.id,t);
    }
    return {...m,rows,all};
  });
  const table=[...totals.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,"hr"));
  table.forEach((p,i)=>p.place=i&&p.points===table[i-1].points?table[i-1].place:i+1);
  for(const {rows} of groups){
    rows.sort((a,b)=>b.points-a.points||2*(b.wins-a.wins)-b.played+a.played||b.sets-a.sets||b.diff-a.diff||
      (!a.points?(totals.get(a.id)?.place??Infinity)-(totals.get(b.id)?.place??Infinity):0)||a.name.localeCompare(b.name,"hr"));
    rows.forEach((p,i)=>p.place=i+1);
  }
  const all=groups.flatMap(m=>m.all);
  const recent=all.filter(g=>g.sets.length).sort((a,b)=>
    (b.played_on||b.result_entered_at||"").localeCompare(a.played_on||a.result_entered_at||"")||b.id-a.id);
  const schedule=all.filter(g=>!g.sets.length&&g.starts_at&&Date.parse(g.starts_at)>=Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
  return {groups,table,recent,schedule,months:[...new Set(groups.map(m=>m.month))]};
}

let saved;
export async function getLeague(){
  if(!import.meta.env?.PORTAL_LIVE) return null;
  if(saved?.expires>Date.now())return saved.data;
  async function read(path){
    const rows=[];
    for(let offset=0;;offset+=500){
      const r=await fetch(api+path+"&limit=500&offset="+offset,{headers:{apikey:publicKey},signal:AbortSignal.timeout(6000)});
      if(!r.ok) throw Error("Supabase "+r.status);
      const page=await r.json();
      rows.push(...page);
      if(page.length<500)return rows;
    }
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
