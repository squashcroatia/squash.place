import {createPublishedCache} from "./published-cache.js";
import {production as isLive} from "./domains.js";
const cached = createPublishedCache();
import {photoText} from "./image-seo.js";
import {topicFor,topics} from "./guides.js";
import { fragment } from "./search.js";
import { articleSources, articleTags, orderedResults } from "./news-format.js";
import photoInfo from "./content/photos.json" with {type:"json"};
import portfolio from "./content/sanity-catalog.json" with {type:"json"};
import publishedCovers from "./content/published-covers.json" with {type:"json"};
import directory from "./content/squash-tereni.json" with {type:"json"};

const project = "lcj9mo6y";
const dataset = "production";
const api = "https://" + project + ".api.sanity.io/v2026-12-15/data/query/" + dataset;
const imageBase = "https://cdn.sanity.io/images/" + project + "/" + dataset + "/";
export const guideSlug = "squash-za-pocetnike";
export const oldGuides = new Set(["gdje-igrati-squash","oprema-za-squash","pravila-squasha",
  "prvi-termin-squash","squash-za-djecu","sto-je-squash","tehnika-taktika-squash"]);
const sections = { Hrvatska:"hrvatska", Svijet:"svijet", "Junior Squash":"juniori", Juniori:"juniori" };
const dateFormat = new Intl.DateTimeFormat("hr-HR", {
  day:"numeric", month:"long", year:"numeric", timeZone:"UTC",
});
const imageFields = '{alt,credit,hotspot,crop,"ref":asset._ref,"file":asset->{originalFilename,source,creditLine}}';
// Request the full Portable Text, sources and results only for the open article.
// Parameters are encoded as JSON values, never interpolated into the GROQ expression.
const storyAddress = 'coalesce(slug.current,"clanak-"+_id)';
const articlesQuery = (images=false) => '*[_type=="article" && defined(title)] | order(coalesce(publishedAt,_createdAt) desc,_id asc){'+
  '_id, _updatedAt, title, "slug":'+storyAddress+', category, tags, excerpt, publishedAt, eventDate, _createdAt, author,'+
  'mainImage'+imageFields+', "text":pt::text(body), "resultPlayers":results[].player,'+
  (images ? '"body":body[_type=="image"]{_type,asset,alt,credit,crop},gallery[]'+imageFields+' }' :
  storyAddress+' == $detail => {body, results[]{player,division,placement}, sources[]{label,url}, photoGalleryUrl, gallery[]'+imageFields+',seoTitle,seoDescription}}');
const courtsQuery = '*[_type=="court" && defined(title)]{_id,title,city,address,phone,email,description,website,"slug":slug.current}';
const mediaQuery = '*[_type=="mediaSource" && defined(title)] | order(group asc,title asc){title,group,description,url}';

export async function published(query, params={}, request=fetch) {
  const url = new URL(api);
  url.searchParams.set("perspective","published");
  url.searchParams.set("query",query);
  for (const [key,value] of Object.entries(params)) url.searchParams.set("$"+key,JSON.stringify(value));
  const response = await request(url, {headers:{Accept:"application/json"}, signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw new Error("Sanity HTTP " + response.status);
  const {result} = await response.json();
  if (!result || typeof result!=="object") throw new Error("Nedostaje rezultat upita.");
  return result;
}

function safeUrl(input) {
  try {
    const url = new URL(input);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch { /* Missing or incomplete links are omitted. */ }
}

// Both hosted portals use published photos. Keep preview-only assets in the offline editor.
const publishedPhotosOnly = import.meta.env?.PORTAL_LIVE;

function catalogPhoto(name) {
  const info=photoInfo[name];
  if (!info || !portfolio[name] || (publishedPhotosOnly && info.previewOnly)) return;
  const credit=info.illustration ? "Squash.place · AI ilustracija" :
    info.caption+" "+info.author+(info.license ? " · "+info.license : "");
  return asPhoto({ref:portfolio[name],alt:info.alt,credit});
}

export function asPhoto(image, coverSlug) {
  const m = /^image-([A-Za-z0-9]+)-(\d+)x(\d+)-([a-z0-9]+)$/.exec(image?.ref || "");
  if (!m) return;
  const [,id,w,h,format] = m;
  const file = image.file || {};
  const name = Object.keys(portfolio).find(key=>portfolio[key]===image.ref);
  const info = Object.hasOwn(photoInfo,name) ? photoInfo[name] : null;
  const credit = image.credit || file.creditLine || "";
  const ai = !!info?.illustration || /AI ilustracija|umjetnom inteligencijom/i.test([file.creditLine,credit].join(" "));
  // Keep the Studio selection only for the specified article and catalog image.
  const selectedCover = name && publishedCovers[coverSlug] === name;
  const previewOnly = (Boolean(info?.previewOnly) && !selectedCover) || /samo za testni pregled/i.test(credit);
  if (publishedPhotosOnly && previewOnly) return catalogPhoto(info?.fallback);
  const dim = (v, max) => Math.round(Math.max(0,Math.min(1,Number(v)||0))*max);
  const crop = image.crop || {};
  const x = dim(crop.left,+w), y = dim(crop.top,+h);
  const width = Math.max(1,w-x-dim(crop.right,+w)), height = Math.max(1,h-y-dim(crop.bottom,+h));
  const base = imageBase + id + "-" + w + "x" + h + "." + format;
  const rect = width!=w || height!=h ? "&rect="+[x,y,width,height].join(",") : "";
  const source = safeUrl(file.source?.url) || info?.source;
  const src = base+"?auto=format&fit=max"+rect;
  return {ref:image.ref,src:src+"&w="+Math.min(1600,width),sanitySrc:src,width,height,
    ...photoText(image.ref,image.alt?.trim() || info?.alt || "",credit.replace(/ · Samo za testni pregled$/i,"").trim()),
    source, licenseUrl:info?.licenseUrl, previewOnly, ai,
    focusX:image.hotspot ? dim(image.hotspot.x,100) : info?.focusX,
    focusY:image.hotspot ? dim(image.hotspot.y,100) : info?.focusY};
}

// Credit catalog entries and images used in articles, excluding unused uploads.
export function photoCatalog(portal) {
  const catalog = new Map(Object.keys(portfolio).map(catalogPhoto).filter(Boolean).map(photo=>[photo.ref,photo]));
  for (const article of [...portal.articles,portal.guide]) {
    if (article?.photo.ref) catalog.set(article.photo.ref,article.photo);
  }
  return [...catalog.values()];
}

export function inlinePhoto(block) {
  return asPhoto({...block,ref:block.asset?._ref});
}

export function edition(rows) {
  if (!Array.isArray(rows)) throw new Error("Nedostaje popis članaka.");
  const news = [], used = new Set();
  let guide;
  const guides=[];
  for (const d of rows) {
    if (!d.title?.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.slug) || oldGuides.has(d.slug) ||
        used.has(d.slug) || d._id?.startsWith("drafts.") || d._id?.startsWith("versions.")) continue;
    used.add(d.slug);
    const category = d.category==="Junior Squash" ? "Juniori" : d.category || "Vijesti";
    const section = Object.hasOwn(sections,category) ? sections[category] : "vijesti";
    const dated = d.publishedAt || d.eventDate || d._createdAt;
    const date = dated.slice(0,10);
    if (!Number.isFinite(Date.parse(date))) continue;
    const paragraphs = (d.text||"").split(/\n+/).filter(Boolean);
    const photo = asPhoto(d.mainImage,d.slug) || {src:"/znak.svg",alt:"Squash.place",width:320,height:320,caption:"Squash.place"};
    const carouselTag = d.tags?.find(tag => /^Vrtuljak [123]$/i.test(tag));
    const tags=articleTags(d).filter(tag=>tag!==carouselTag);
    const isLink=tag=>/^poveži:/i.test(tag);
    const article = {
      slug:d.slug, title:d.title, summary:d.excerpt ?? paragraphs[0]?.slice(0,240) ?? "",
      category, section, date, publishedAt:d.publishedAt,
      modified:Date.parse(d._updatedAt)>=Date.parse(dated) && Date.parse(d._updatedAt)<=Date.now() ? d._updatedAt : undefined, dateLabel:dateFormat.format(new Date(date)), order:dated,
      tags:tags.filter(tag=>!isLink(tag)),
      relatedPaths:tags.filter(isLink).map(tag=>tag.slice(tag.indexOf(":")+1).trim()),
      featured:d.tags?.some(s=>s?.toLowerCase()==="istaknuto"), author:d.author,
      paragraphs, body:d.body, photo, minutes:Math.max(1, Math.ceil((d.text||"").trim().split(/\s+/).length/150)),
      results:orderedResults(d.results), gallery:safeUrl(d.photoGalleryUrl),
      inlinePhotos:(d.body || []).filter(b=>b._type==="image").map(inlinePhoto).filter(Boolean),
      galleryPhotos:(d.gallery||[]).map(image=>asPhoto(image)).filter(Boolean),
      sources:articleSources(d.sources ?? []).flatMap(s=>safeUrl(s.url) ? [{name:s.label || s.url,url:safeUrl(s.url)}] : []),
      seoTitle:d.seoTitle,seoDescription:d.seoDescription,
    };
    if (d.slug===guideSlug) guide=article;
    else if (topicFor(d.slug)) guides.push(article);
    else if (d.slug.startsWith("vodic-") || d.tags?.includes("Squash vodič")) continue;
    else news.push(article);
  }
  news.sort((a,b)=>b.date.localeCompare(a.date) || Number(!!b.featured)-Number(!!a.featured) || b.order.localeCompare(a.order));
  const lead = news[0];
  return {articles:news,lead,guide,guides};
}

function courts(rows) {
  // The directory keeps local booking methods, map locality names and court counts.
  return rows.filter(r=>r.title && r.city && r.address).map(r=>{
    const id = r._id.startsWith("legacy-court-") ? r._id.slice(13) : r.slug;
    const local=directory.find(d=>fragment(d.name)===id || (id==="squasher" && d.method==="app"));
    const name = r.title==="Squasher" ? "SQUASHer Osijek" : r.title;
    const parts = r.address.match(/^(.*),\s*(\d{5})\s+(.+)$/);
    const city = r.city.includes("(") || id==="squasher" ? parts?.[3] || r.city : r.city;
    const phone = r.phone || undefined, contactUrl=safeUrl(r.website);
    const method = local?.method || (contactUrl?"online":"phone");
    const note = r.description?.split(/\n(?:Izvor podataka|Vrsta kontakta):/)[0];
    const source = safeUrl(r.description?.split("\nIzvor podataka: ")[1]) || local?.source || contactUrl;
    return {...local, name, city, address:parts?.[1] || r.address, postal:parts?.[2] || "",
      method:!phone && contactUrl && ["phone","resort"].includes(method) ? "online" : method,
      phone, email:r.email, contactUrl, note, source};
  });
}

export const eventsQuery = '*[_type=="calendarEvent"] | order(startDate asc,title asc){title,city,category,startDate,endDate,group,url,note,profile,cancelled,abroad,reza}';

export function calendarEvents(rows) {
  return rows.flatMap(row=>{
    const {title:name,city,category:type,startDate:from,group,note,cancelled,abroad,reza} = row;
    const to = row.endDate || from;
    if (!name || !city || !type || !from || from>to ||
        !["turniri","juniori","masters","svijet"].includes(group)) return [];
    const profile = ["/natjecanja/croatian-junior-open/","/natjecanja/croatian-masters/"].includes(row.profile)
      ? row.profile : undefined;
    return [{name,city,type,from,to,group,note,cancelled,abroad,reza,profile,href:safeUrl(row.url)}];
  });
}

export async function forPage(path,request=fetch) {
  const story = /^\/vijesti\/([^/]+)\/?$/.exec(path)?.[1];
  const topic=topics.find(t=>path==="/squash/"+t.slug+"/");
  const detail = topic ? "vodic-"+topic.slug : path==="/za-pocetnike/" ? guideSlug : story || "";
  const search = path==="/pretraga.json" || path==="/pretraga/";
  const cityPage = !topic && path!=="/squash/" && path.startsWith("/squash/");
  const articles = path==="/rss.xml" || path==="/squash/" || cityPage || !!detail || search || path==="/lige/zavrtnica/" || /^\/(?:(?:hrvatska|svijet|vijesti|juniori|fotografije)\/|(?:klubovi|natjecanja)\/[^/]+\/|sitemap\.xml)?$/.test(path);
  const includeCourts = !!story || cityPage || path==="/sitemap.xml" || search || path==="/hrvatska/squash-tereni/" || /^\/(klubovi|natjecanja)\//.test(path);
  const media = path==="/media/" || path==="/media-clanci/";
  const fields = [];
  const calendar = path==="/" || path==="/kalendar/" || search || path.startsWith("/natjecanja/");
  if (calendar) fields.push('"events":'+eventsQuery);
  if (articles) {
    const titlesOnly = '*[_type=="article" && defined(title)] | order(coalesce(publishedAt,_createdAt) desc,_id asc){_id,title,"slug":'+storyAddress+',category,tags,publishedAt,eventDate,_createdAt,"resultPlayers":results[].player}';
    fields.push('"news":'+(path==="/lige/zavrtnica/" ? titlesOnly : articlesQuery(path==="/sitemap.xml")));
  }
  if (includeCourts) fields.push('"courts":'+courtsQuery);
  if (media) fields.push('"media":'+mediaQuery);
  if (!fields.length) return {};
  const query="{"+fields.join(",")+"}";
  const get=()=>published(query,articles?{detail}:{},request);
  const data = isLive && request===fetch && detail.length<200
    ? await cached(JSON.stringify([query,detail]),get) : await get();
  return {
    ...(calendar ? {events:calendarEvents(data.events)} : {}),
    ...(articles ? edition(data.news) : {}),
    ...(includeCourts ? {courts:courts(data.courts)} : {}),
    ...(media ? {media:data.media.filter(m=>safeUrl(m.url))} : {}),
  };
}
