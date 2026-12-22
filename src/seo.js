import {indexPhotos} from "./image-seo.js";
import {fragment} from "./search.js";

export function itemList(items) {
  return {"@type":"ItemList",numberOfItems:items.length,itemListElement:items.map((item,i)=>({
    "@type":"ListItem",position:i+1,item
  }))};
}

const courtId=(court,site)=>new URL("/hrvatska/squash-tereni/#"+fragment(court.name),site).href;

export function profileEntity(profile, url) {
  const type = {klubovi:"SportsOrganization", natjecanja:"Thing"}[profile.type];
  return {"@type":type, "@id":url+"#entity", url, name:profile.name, description:profile.description,
    ...(profile.court && {location:{"@type":"SportsActivityLocation","@id":courtId(profile.court,url),name:profile.court.name}})};
}

export function courtList(courts, site, path="/hrvatska/squash-tereni/") {
  return itemList(courts.map(c=>({
    "@type":"SportsActivityLocation", "@id":courtId(c,site), name:c.name,
    telephone:c.phone || undefined, url:new URL(path+"#"+fragment(c.name),site).href,
    address:{"@type":"PostalAddress",addressCountry:"HR",addressLocality:c.city,
      streetAddress:c.address,postalCode:c.postal || undefined}
  })));
}

export function breadcrumbs(url, title, article, profile) {
  if (url.pathname==="/") return;
  const items=[["Početna","/"]];
  if (profile) items.push(["Klubovi i natjecanja","/profili/"]);
  if (article && article.section!=="za-pocetnike") items.push(["Vijesti","/vijesti/"]);
  if (url.pathname==="/hrvatska/squash-tereni/") items.push(["Hrvatska","/hrvatska/"]);
  if (article?.section==="za-pocetnike") items.push(["Squash vodič","/squash/"]);
  else if (url.pathname!=="/squash/" && url.pathname.startsWith("/squash/")) items.push(["Hrvatska","/hrvatska/"],["Squash tereni u Hrvatskoj","/hrvatska/squash-tereni/"]);
  items.push([profile?.name || article?.title || title.replace(/ — Squash\.place$/,""), url.href]);
  return {"@type":"BreadcrumbList",itemListElement:items.map(([name,path],i)=>({
    "@type":"ListItem", position:i+1, name, item:new URL(path,url).href
  }))};
}

export const escapeXml = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export function portalMap(paths, articles, site, now=Date.now(), extra=[]) {
  const pages=new Map([...articles.map(a=>["/vijesti/"+a.slug+"/",a]),...extra.map(([path,,story])=>[path,story])]);
  const dates=new Map([...articles.map(a=>["/vijesti/"+a.slug+"/",a.modified]),...extra]);
  const recent=new Map(articles.filter(a=>{
    const time=Date.parse(a.publishedAt);
    return time<=now && time>now-48*3600000;
  }).slice(0,1000).map(a=>["/vijesti/"+a.slug+"/",a]));
  const entries=[...new Set(paths)].sort().map(path=>{
    const article=recent.get(path);
    const news=article ? "<news:news><news:publication><news:name>Squash.place</news:name><news:language>hr</news:language></news:publication>"+
      "<news:publication_date>"+new Date(article.publishedAt).toISOString()+"</news:publication_date>"+
      "<news:title>"+escapeXml(article.title)+"</news:title></news:news>" : "";
    const date=dates.get(path);
    const lastmod=Date.parse(date)<=now ? "<lastmod>"+new Date(date).toISOString()+"</lastmod>" : "";
    const images=indexPhotos(pages.get(path)).slice(0,1000).map(p=>
      "<image:image><image:loc>"+escapeXml(p.src)+"</image:loc></image:image>").join("");
    return "<url><loc>"+escapeXml(new URL(path,site).href)+"</loc>"+lastmod+news+images+"</url>";
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'+entries.join("\n")+"\n</urlset>";
}
