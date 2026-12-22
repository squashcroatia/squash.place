import {guides} from "../guides.js";
import {courtCities} from "../court-cities.js";
import {hub} from "../domains.js";
import { articles as archive, categories } from "../articles.js";
import { rankingPages } from "../rankings.js";
import { leagues, calendarGroups } from "../calendar.js";
import locations from "../content/squash-tereni.json" with {type:"json"};
import { fragment } from "../search.js";
import { profiles, types } from "../profiles.js";

export function GET({locals}) {
  const {articles,courts,guide} = locals.portal ?? {articles:archive,courts:locations};
  const links = [
    {title:"Za klubove i organizatore",href:"/za-klubove/",keywords:"najava turnira suradnja rezultati raspis klubovi savezi"},
    { title:"Liga Zavrtnica", href:hub, keywords:"Zagreb igrači rezultati raspored poredak lige" },
    { title: "Squash tereni u Hrvatskoj", href: "/hrvatska/squash-tereni/", keywords: "pronađi teren rezervacija" },
    { title: "Kalendar squash natjecanja", href: "/kalendar/", keywords: "turniri prvenstva" },
    { title: "Lige u Hrvatskoj", href: "/lige/", keywords: leagues.map(c => c.name + " " + c.city).join(" ") },
    {title:"Squash vodič",href:"/squash/",keywords:"osnove pravila oprema početnici"},
    ...guides(locals.portal).map(g=>({title:g.title,href:g.href,meta:g.category,keywords:[g.summary,...g.tags].join(" ")})),
    ...rankingPages.map(({label, slug}) => ({title: label, href: `/ranking/${slug}/`, keywords: "ranking"})),
    ...categories.map(({name,slug}) => ({title: name, href: `/${slug}/`})),
    ...(!locals.portal || guide ? [{title:guide?.title ?? "Za početnike",href:"/za-pocetnike/",keywords:"squash oprema trening prvi termin pravila servis poeni setovi "+(guide?.summary||"")}] : []),
    {title:"Mediji",href:"/media/"},
    ...calendarGroups.map(group => ({
      title: group.title, href: "/kalendar/#" + group.id,
      keywords: group.events.map(event => [event.name, event.city, event.type].join(" ")).join(" "),
    })),
    ...courtCities(courts).map(a=>({title:"Squash "+a.where,href:a.href,keywords:"tereni rezervacija "+a.name+" "+a.places.join(" ")})),
    ...courts.map(({city, name, address, postal}) => ({
      title: name, meta: `Squash tereni · ${city}`, keywords: address + " " + postal,
      href: "/hrvatska/squash-tereni/#" + fragment(name),
    })),
    ...rankingPages.flatMap(({label, slug, players}) =>
      players.map(({name, country}) => ({
        title: name, meta: label + " · " + country,
        href: `/ranking/${slug}/#${fragment(name)}`,
      })),
    ),
    ...profiles.map(p => ({title:p.name, href:p.href, meta:"Profili · " + types[p.type]})),
    ...articles.map(({title,slug,category,dateLabel,summary,tags}) => ({
      title, href: `/vijesti/${slug}/`, meta: category + " · " + dateLabel, tags, keywords: [summary,...(tags ?? [])].join(" "),
    })),
  ];
  return Response.json(links);
}
