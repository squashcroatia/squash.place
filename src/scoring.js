export const season = "2026/2027";
export const coefficients = [2,1.4,1,.7,.5];
export const score = g => {
  const wins=g.sets.filter(([a,b])=>a>b).length;
  return [wins,g.sets.length-wins];
};
export const emptyStats=()=>({played:0,wins:0,setsWon:0,setsLost:0,pointsWon:0,pointsLost:0});
export function record(p,g,id){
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

export const weightedPoints=(total,points,weight)=>Math.round((total+points*weight)*10)/10;
export function compareRows(a,b) {
  return b.points-a.points || (2*b.wins-b.played)-(2*a.wins-a.played) ||
    (b.setsWon-b.setsLost)-(a.setsWon-a.setsLost) ||
    (b.pointsWon-b.pointsLost)-(a.pointsWon-a.pointsLost);
}
