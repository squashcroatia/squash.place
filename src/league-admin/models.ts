export type Contact = {
  player_id: number;
  phone: string | null;
  email: string | null;
};
export type Player = { id: number; name: string };
export type Month = {
  id: number;
  season: string;
  month: string;
  league: number;
  published: boolean;
  season_approved?: boolean;
};
export type Entry = { month_id: number; player_id: number };
export type Match = {
  id: number;
  month_id: number;
  a: number;
  b: number;
  starts_at: string | null;
  court: number | null;
  played_on?: string | null;
  result_entered_at?: string | null;
  sets: [number, number][];
};
