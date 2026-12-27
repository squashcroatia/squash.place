import {collectPages} from "../league-data.js";
import {createClient} from "@supabase/supabase-js";
import {leagueOrigin,publicKey} from "../league-config.js";
export const authKey = "zavrtnica-admin:" + leagueOrigin;
export const db = createClient(leagueOrigin, publicKey, {
  auth: {
    storage: window.sessionStorage,
    storageKey: authKey,
    detectSessionInUrl: false,
  },
});


export async function all<T>(table: string, order: string, secondary?: string) {
  return collectPages<T>(async(start,limit)=>{
    let query = db!
      .from(table)
      .select("*")
      .order(order, { ascending: false });
    if (secondary) query = query.order(secondary);
    const { data, error } = await query.range(start, start + limit - 1);
    if (error) throw error;
    return data as T[];
  });
}
