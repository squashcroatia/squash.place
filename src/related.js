import {normalize} from "./search.js";
import {profiles} from "./profiles.js";
import {calendarGroups} from "./calendar.js";
import {courtCities} from "./court-cities.js";

// Only use editorial metadata and the lead. A city in the match report may be
// the previous stop on the tour, or the home town of an opponent.
function terms(article) {
  return normalize([article.title,article.slug,article.summary,...(article.tags ?? [])]
    .join(" ")).replace(/[^a-z0-9]+/g," ");
}
const localNames = {
  zagreb:/\b(zagreb\w*|zavrtnic\w*|zg open\w*)\b/,
  osijek:/\b(osijek\w*|osjec\w*|brijest\w*|squasher)\b/,
  cakovec:/\b(cakovec|cakovc\w*|cakoveck\w*)\b/,
  "slavonski-brod":/\b(slavonsk\w* brod\w*|squash klub brod\w*)\b/,
  rijeka:/\b(rijeka|rijeke|rijeku|u rijeci|rijeck\w*|kostren\w*|buzdoh\w*|cavl\w*)\b/,
  dubrovnik:/\b(dubrovnik\w*|dubrovack\w*|orasac|orascu)\b/,
  porec:/\b(porec\w*|fuskulin\w*|u taru|lantern\w*)\b/,
  pula:/\b(pula|pule|pulu|u puli|pulsk\w*|verudel\w*)\b/,
  novigrad:/\bnovigrad\w*\b/,
  kotoriba:/\bkotorib\w*\b/,
  kutina:/\b(kutin\w*|kutinsk\w*)\b/,
  djakovo:/\bdakov\w*\b/,
};
const namedEvents = {
  "croatian-junior-open":/\b(croatian|zagreb) junior open\w*\b/,
  "croatian-masters":/\bcroatian masters\w*\b/,
  "liga-zavrtnica":/\b(lig[aeiu] (na )?zavrtnic\w*|zavrtnick\w* lig[aeiu])\b/,
  "liga-medimurje":/\b(lig[aeiu] (skvosh klub[au]? )?medimurj\w*|medimursk\w* lig[aeiu])\b/,
  "squasher-liga":/\b(squasher lig[aeiu]|lig[aeiu] squasher\w*)\b/,
};
const themes = [
  ["olimpijske-igre",/\bolimpijsk\w* igr\w*\b/],
  ["ekipe",/\b(ekipn\w*|reprezentacij\w*)\b/],
  ["svjetsko",/\bsvjetsk\w* (prvenstv\w*|naslov\w*)\b/],
  ["europa",/\b(europsk\w* (prvenstv\w*|prvac\w*|igr\w*)|prvenstv\w* europe)\b/],
  ["psa",/\bpsa\b/],
];

export function contextFor(article,areas) {
  const text=terms(article);
  const event=profiles.find(p=>namedEvents[p.slug]?.test(text));
  const namedClub=profiles.find(p=>p.type==="klubovi" && (
    p.tags?.some(t=>article.slug.includes(t)) || text.includes(normalize(p.name)) ||
    (p.slug==="squash-klub-medimurje-cakovec" && /\b(skvosh|squash) klub\w* medimurj\w*/.test(text))
  ));
  const city=(event && profileCity(event,areas)) ?? (namedClub && profileCity(namedClub,areas)) ??
    areas.find(a=>localNames[a.slug]?.test(text));
  const club=profiles.find(p=>p.type==="klubovi" && p.court && city?.places.includes(p.court.city));
  const venueLeague=!event && /\bzavrtnic\w*/.test(text) && profiles.find(p=>p.slug==="liga-zavrtnica");
  const series=/\bmasters\w*\b/.test(text) ? "masters" :
    article.section==="juniori" || /\bjunior open\w*\b/.test(text) ? "juniori" : null;
  const topic=series ? null : themes.find(([,pattern])=>pattern.test(text))?.[0];
  const calendar=series || (city ? "turniri" : article.section==="svijet" || topic ? "svijet" : null);
  const tags=new Set((article.tags ?? []).map(normalize)
    .filter(tag=>tag.length>3 && !/^(istaknuto|squash|hrvatska|hrvatski juniori|masters|juniori|20\d\d)$/.test(tag)));
  return {event,city,club,venueLeague,namedClub,series,topic,calendar,tags};
}

export function profileCity(profile,areas) {
  return areas.find(a=>a.events?.includes(profile.slug) ||
    (profile.court && a.places.includes(profile.court.city)));
}

function relevance(a,b) {
  if(a.event && a.event===b.event) return 100;
  if (a.series!==b.series) return 0;
  const shared=[...a.tags].filter(tag=>b.tags.has(tag)).length;
  return (a.city && a.city===b.city ? 12 : 0) +
    (a.series && a.series===b.series ? 8 : 0) +
    (a.topic && a.topic===b.topic ? 10 : 0) + Math.min(shared,3)*2;
}

export function relatedLinks(article,articles,courts) {
  const areas=courtCities(courts);
  const current=contextFor(article,areas);
  const links=[];
  const add=link=>{
    if(link && links.length<3 && !links.some(l=>l.href===link.href)) links.push(link);
  };
  const page=p=>p && {href:p.href,label:p.name,kind:p.type==="klubovi"?"Klub":"Natjecanje"};
  const location=a=>a && {href:a.href,label:"Squash "+a.where,kind:"Tereni"};
  const dates=g=>g && {href:"/kalendar/#"+g.id,label:g.title,kind:"Kalendar"};
  const news=a=>({href:"/vijesti/"+a.slug+"/",label:a.title,kind:"Vijesti",article:a});
  const others=articles.filter(a=>a.slug!==article.slug);

  // An editor can explicitly select a subset. Never put unchecked tag values into href.
  if(article.relatedPaths?.length){
    const choices=[...profiles.map(page),...areas.map(location),...calendarGroups.map(dates),...others.map(news)];
    for(const path of article.relatedPaths) add(choices.find(c=>c.href===path));
    return links;
  }
  add(page(current.event));
  add(location(current.city));
  add(page(current.club));
  add(page(current.venueLeague));
  if(links.length===3) return links;
  const subject=article.slug.split("-").slice(0,2).join("-");
  const ranked=others.map(a=>{
    const score=relevance(current,contextFor(a,areas));
    const sameSubject=a.slug.startsWith(subject+"-");
    return {a,score:score && score<100 && sameSubject ? score+4 : score};
  })
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score || (b.a.date||"").localeCompare(a.a.date||""));
  if(ranked[0]?.score===100) add(news(ranked[0].a));
  add(dates(calendarGroups.find(g=>g.id===current.calendar)));
  for(const match of ranked) add(news(match.a));
  return links;
}
