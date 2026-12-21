import { rankingPages, croatianPlayers } from "./rankings.js";
import { tournaments, leagues } from "./calendar.js";
import { fragment, normalize } from "./search.js";
import courts from "./content/squash-tereni.json" with { type: "json" };

const localPlayers = [
  ["Franka Vidović", "Hrvatska reprezentativka iz Zagreba. Osvojila je Ljubljana Dragon Open i Austrian Open 2026.", "https://www.squashinfo.com/player/11573-franka-vidovic"],
  ["Martin Kegel", "Pobjednik pojedinačnog prvenstva Hrvatske u Čakovcu 2025."],
  ["Dora Režić", "Pobjednica kategorije U17 na Croatian Junior Openu 2024. i članica brončane hrvatske ekipe u Diviziji 3 2026."],
  ["Igor Levak","Na pojedinačnom prvenstvu Hrvatske u Čakovcu 2025. ostvario je najbolji rezultat domaćih igrača."],
];
const players = new Map(localPlayers.map(([name, description, source]) => [name,{name,description,source,country:"CRO"}]));
for (const table of rankingPages) {
  for (const player of table.players) players.set(player.name,{...player,table:table.slug, label:table.label});
}
for (const player of croatianPlayers) {
  players.set(player.name,{...players.get(player.name), ...player, label:player.gender==="female" ? "Ženska PSA ljestvica" : "Muška PSA ljestvica"});
}
const clubs = [
  {name:"Squash klub Međimurje Čakovec", title:"Squash Arena Čakovec", description:"Domaćin pojedinačnog prvenstva Hrvatske i ekipni prvak Hrvatske 2025.", tags:["medimurje-ekipni","kegel-prvak"]},
  {name:"Squash klub Brod",title:"Squash klub Brod",description:"Kontakt i rezervacije za squash u Slavonskom Brodu."},
  {name:"SQUASHer Osijek", title:"SQUASHer Osijek",description:"Domaća liga i rezervacije u Brijestu kod Osijeka."},
].map(club => ({...club,court:courts.find(c=>c.name===club.title)}));
const competitions = [
  {name:"Croatian Junior Open", slug:"croatian-junior-open", description:"Međunarodni juniorski turnir u Zagrebu iz kalendara Europske squash federacije.", tags:["croatian-junior-open","zagreb-junior-open"]},
  {name:"Croatian Masters",slug:"croatian-masters",description:"Zagrebački turnir iz europskog Masters ciklusa.",tags:["croatian-masters"]},
  {name:"Liga Skvosh Klub Međimurje",slug:"liga-medimurje",description:"Natjecanja u Čakovcu, raspored i poredak liga.",title:"Squash Arena Čakovec"},
  {name:"Liga Zavrtnica",slug:"liga-zavrtnica",description:"Liga na zagrebačkoj Zavrtnici.",title:"THE Fitness & Squash Zavrtnica"},
  {name:"SQUASHer liga",slug:"squasher-liga",description:"Raspored i ligaški poredak u Brijestu kod Osijeka.",title:"SQUASHer Osijek"},
];
export const types = {igraci:"Igrači", klubovi:"Klubovi", natjecanja:"Natjecanja"};
export const profiles = Object.entries({igraci:[...players.values()], klubovi:clubs, natjecanja:competitions}).flatMap(([type,items]) =>
  items.map(item => {
    const slug = item.slug || fragment(item.name);
    const href = `/${type}/${slug}/`;
    const events = type === "natjecanja" ? [...tournaments,...leagues].filter(e => e.profile === href || e.name === item.name) : [];
    return {...item,slug,type,href,events,
      court: item.title ? courts.find(c=>c.name===item.title) : undefined,
    };
  })
);
export function articleProfiles(article) {
  const full = normalize([article.title,article.summary,...article.paragraphs,...(article.tags ?? [])].join(" "));
  return profiles.filter(p => p.type === "igraci" ?
    full.includes(normalize(p.name)) || article.slug.startsWith(fragment(p.name)) :
    p.tags?.some(tag => article.slug.includes(tag)));
}
