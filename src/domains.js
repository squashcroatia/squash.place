// Only the separate production build should link to the public domains.
export const production = typeof __SQUASH_PRODUCTION__ !== "undefined" && __SQUASH_PRODUCTION__;
const splitPreview = !production && typeof __SPLIT_APP__ !== "undefined" && __SPLIT_APP__;
export const portalOrigin = splitPreview ? "https://squash-portal-staging.squashcroatia.workers.dev" : "https://squash.place";
export const leagueOrigin = splitPreview ? "https://squash-liga-staging.squashcroatia.workers.dev" : "https://liga.squash.place";
export const leaguePath = "/lige/zavrtnica/";
export const adminPath = leaguePath+"admin/";
export const hub = production || splitPreview ? leagueOrigin+"/" : leaguePath;
export const home = production || splitPreview ? portalOrigin+"/" : "/";

const views = new Map([
  ["Ljestvica","poredak"], ["Sezona","sezona"], ["Najaktivniji","statistika"],
  ["Rezultati","rezultati"], ["Pravila","pravila"], ["Pravila lige","pravila"],
]);

export function resolveDomain(url, live = production || !!splitPreview) {
  const { pathname, search, searchParams } = url;
  const path = pathname.replace(/\/?$/, "/");
  if (!live) return path==="/admin/" ? {redirect:adminPath} : {};
  const league = url.hostname===new URL(leagueOrigin).hostname;
  if (path===adminPath || path==="/admin/") {
    if (league && pathname==="/admin/") return {rewrite:adminPath};
    return {redirect:leagueOrigin+"/admin/"};
  }
  const view = views.get(searchParams.get("view"));
  if (path===leaguePath || (pathname==="/" && (view || searchParams.has("igrac") || searchParams.has("prikaz")))) {
    const target = new URL(leagueOrigin);
    target.search=search;
    if (view) {
      target.searchParams.delete("view");
      target.searchParams.set("prikaz",view);
    }
    if (!league || pathname!=="/" || view) return {redirect:target.href};
  }
  if (!league) return {};
  if (pathname==="/") return {rewrite:leaguePath};
  // Keep the search endpoint, public assets and generated scripts same-origin.
  if (pathname.startsWith("/_astro/") || pathname.includes(".")) return {};
  return {redirect:portalOrigin+pathname+search};
}
