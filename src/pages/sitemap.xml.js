import {articles,categories} from "../articles.js";
import {rankingPages} from "../rankings.js";
import {escapeHtml} from "../lib/content.js";
export function GET(){
 const paths=["/","/hrvatska/squash-tereni/","/media/","/kalendar/",...rankingPages.map(r=>`/ranking/${r.slug}/`),...categories.map(c=>`/${c.slug}/`),...articles.map(a=>`/vijesti/${a.slug}/`)];
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...new Set(paths)].map(p=>'<url><loc>'+escapeHtml(new URL(p,"https://squash.place").href)+'</loc></url>').join("")+'</urlset>';
 return new Response(xml,{headers:{"Content-Type":"application/xml; charset=utf-8"}});
}
