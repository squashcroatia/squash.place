import { tournaments, leagues } from "./calendar.js";
import { fragment } from "./search.js";
import courts from "./content/squash-tereni.json" with { type: "json" };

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
export const types = {klubovi:"Klubovi", natjecanja:"Natjecanja"};
export const profiles = Object.entries({klubovi:clubs, natjecanja:competitions}).flatMap(([type,items]) =>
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
  return profiles.filter(p => p.tags?.some(tag => article.slug.includes(tag)));
}
