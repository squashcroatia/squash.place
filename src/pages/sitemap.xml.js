import {guides} from "../guides.js";
import {courtCities} from "../court-cities.js";
import { portalMap } from "../seo.js";
import { rankingPages } from "../rankings.js";
import { profiles } from "../profiles.js";
import { articles as archive } from "../articles.js";

export function GET({site,locals}) {
  const articles = locals.portal?.articles ?? archive;
  const paths = [
    "/", "/vijesti/", "/hrvatska/", "/svijet/", "/juniori/", "/lige/", "/kalendar/",
    "/hrvatska/squash-tereni/", "/media/", "/fotografije/", "/profili/", "/za-klubove/", "/kontakt/",
    ...(!locals.portal || locals.portal.guide ? ["/za-pocetnike/"] : []),
    "/squash/", ...guides(locals.portal).map(g=>g.href),
    ...rankingPages.map(p=>"/ranking/"+p.slug+"/"),
    ...courtCities(locals.portal?.courts).map(a=>a.href),
    ...profiles.map(p=>p.href),
    ...articles.map(a=>"/vijesti/"+a.slug+"/"),
  ];
  const extra=[["/za-pocetnike/",locals.portal?.guide?.modified,locals.portal?.guide],
    ...guides(locals.portal).map(g=>[g.href,g.modified,g])];
  return new Response(portalMap(paths, articles, site, Date.now(), extra), {
    headers:{"Content-Type":"application/xml; charset=utf-8"},
  });
}
