import {articles as archive} from "../articles.js";
import {escapeXml} from "../seo.js";

export function GET({site,locals}) {
  const now=Date.now();
  const items=(locals.portal?.articles ?? archive)
    .filter(a=>Date.parse(a.publishedAt || a.date)<=now && !a.slug.startsWith("vodic-") && a.section!=="za-pocetnike")
    .sort((a,b)=>Date.parse(b.publishedAt || b.date)-Date.parse(a.publishedAt || a.date))
    .slice(0,30).map(a=>{
      const url=escapeXml(new URL("/vijesti/"+a.slug+"/",site).href);
      return "<item><title>"+escapeXml(a.title)+"</title><link>"+url+"</link><guid>"+url+"</guid>"+
        "<pubDate>"+new Date(a.publishedAt || a.date).toUTCString()+"</pubDate>"+
        "<description>"+escapeXml(escapeXml(a.summary || ""))+"</description></item>";
    });
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'+
    '<title>Squash.place – Vijesti</title><link>'+site.href+'</link><language>hr</language>'+
    '<description>Squash vijesti iz Hrvatske i svijeta</description>'+items.join("\n")+'</channel></rss>';
  return new Response(xml,{headers:{"Content-Type":"application/rss+xml; charset=utf-8"}});
}
