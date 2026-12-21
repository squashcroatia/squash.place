import { rankingPages } from "../rankings.js";
import { profiles } from "../profiles.js";
import { articles as archive } from "../articles.js";

export function GET({site,locals}) {
  const articles = locals.portal?.articles ?? archive;
  const paths = [
    "/", "/vijesti/", "/hrvatska/", "/svijet/", "/juniori/", "/lige/", "/kalendar/",
    "/hrvatska/squash-tereni/", "/media/", "/fotografije/", "/profili/",
    ...(!locals.portal || locals.portal.guide ? ["/za-pocetnike/"] : []),
    ...rankingPages.map(p=>"/ranking/"+p.slug+"/"),
    ...profiles.map(p=>p.href),
    ...articles.map(a=>"/vijesti/"+a.slug+"/"),
  ];
  const entries = [...new Set(paths)].sort().map(p=>"<url><loc>"+new URL(p,site).href.replaceAll("&","&amp;")+"</loc></url>");
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries.join("\n")+"\n</urlset>", {
    headers:{"Content-Type":"application/xml; charset=utf-8"},
  });
}
