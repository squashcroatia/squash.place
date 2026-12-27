import {createClient} from "@supabase/supabase-js";
import {leagueOrigin,publicKey} from "../league-config.js";
export const db = createClient(leagueOrigin, publicKey, {
  auth: {
    storage: window.sessionStorage,
    storageKey: "zavrtnica-admin:" + leagueOrigin,
    detectSessionInUrl: false,
  },
});


export async function all<T>(table: string, order: string, secondary?: string) {
  const rows: T[] = [];
  for (let start = 0; ; start += 500) {
    let query = db!
      .from(table)
      .select("*")
      .order(order, { ascending: false });
    if (secondary) query = query.order(secondary);
    const { data, error } = await query.range(start, start + 499);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 500) return rows;
  }
}
