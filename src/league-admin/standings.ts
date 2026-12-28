import type {Player,Entry,Match,Month} from "./models";
import {standings} from "../standings.js";

type Row = Player & {points:number;played:number;wins:number;setsWon:number;setsLost:number;pointsWon:number;pointsLost:number;place:number};
const display = (p:Row) => ({...p,sw:p.setsWon,sl:p.setsLost,pw:p.pointsWon,pl:p.pointsLost});

// Only published months contribute to seasonal points. Drafts remain editable.
export function adminStandings(months:Month[],players:Player[],entries:Entry[],matches:Match[]){
  const result = standings(months,entries,players,matches) as {groups:{id:number;rows:Row[]}[];table:Row[]};
  const groups = new Map(result.groups.map(g=>[g.id,g.rows.map(display)]));
  return {groups,seasonRank:result.table.map(display)};
}
