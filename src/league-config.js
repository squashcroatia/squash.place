import {production} from "./domains.js";

// Only public project keys. Offline and preview builds always use the test project.
export function leagueConfig(live = false) {
  const leagueOrigin = live
    ? "https://huicowbbxpwdsxdazvyl.supabase.co"
    : "https://ndjwmljcmpenhptqufvg.supabase.co";
  const publicKey = live
    ? "sb_publishable_8_JhZldyi-SCpWu0sJ5QDA_6yZoCJfC"
    : "sb_publishable_h0GG2dAzSLZXnznJQw92pQ_cmBS61iN";
  return {leagueOrigin, publicKey, api: leagueOrigin + "/rest/v1/"};
}
export const {leagueOrigin,publicKey,api} = leagueConfig(production);
