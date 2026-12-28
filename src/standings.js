import {coefficients,record,emptyStats,weightedPoints,compareRows} from "./scoring.js";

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
      t.points=weightedPoints(t.points,p.points,weight);
      totals.set(p.id,t);
    }
    return {...m,rows,all};
  });
  const table=[...totals.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,"hr"));
  table.forEach((p,i)=>p.place=i&&p.points===table[i-1].points?table[i-1].place:i+1);
  for(const {rows} of groups){
    rows.sort((a,b)=>compareRows(a,b)||
      (!a.points?(totals.get(a.id)?.place??Infinity)-(totals.get(b.id)?.place??Infinity):0)||a.name.localeCompare(b.name,"hr"));
    rows.forEach((p,i)=>p.place=i+1);
  }
  const all=groups.flatMap(m=>m.all);
  const recent=all.filter(g=>g.sets.length).sort((a,b)=>
    (b.played_on||b.result_entered_at||"").localeCompare(a.played_on||a.result_entered_at||"")||b.id-a.id);
  const schedule=all.filter(g=>!g.sets.length&&g.starts_at&&Date.parse(g.starts_at)>=Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
  return {groups,table,recent,schedule,months:[...new Set(groups.map(m=>m.month))]};
}

