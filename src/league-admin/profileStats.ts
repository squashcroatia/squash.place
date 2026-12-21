export type LeagueMonth = {
  id: number;
  month: string;
  season: string;
  league: number;
  published: boolean;
};
export type LeagueMatch = {
  id: number;
  month_id: number;
  a: number;
  b: number;
  sets: [number, number][];
  played_on?: string | null;
  result_entered_at?: string | null;
};
export function movementStatus(
  index: number,
  rows: { played: number }[],
  league: LeagueMonth,
  months: LeagueMonth[],
) {
  const started = rows.some((p) => p.played > 0);
  if (!started) return "";
  if (rows[index].played === 0) return "inactive";
  const adjacent = (offset: number) =>
    months.some(
      (m) =>
        m.published &&
        m.month === league.month &&
        m.season === league.season &&
        m.league === league.league + offset,
    );
  if (index >= rows.length - 2 && adjacent(1)) return "relegation";
  if (index < 2 && adjacent(-1)) return "promotion";
  return "";
}
export function orientMatch<T extends LeagueMatch>(
  match: T,
  playerId: number,
): T {
  if (match.b !== playerId) return match;
  return {
    ...match,
    a: match.b,
    b: match.a,
    sets: match.sets.map(([a, b]): [number, number] => [b, a]),
  };
}
