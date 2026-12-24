import { hub } from "./domains.js";
import esf from "./content/esf-tournaments.json" with { type: "json" };
import skvosh from "./content/skvosh-leagues.json" with { type: "json" };
import local from "./content/local-tournaments.json" with { type: "json" };
import international from "./content/international-events.json" with { type: "json" };
import { esfSnapshot, skvoshSnapshot, localTournaments, zagrebDate } from "./feed-schema.js";

export const internationalCalendars = [
  { label: "Europski kalendar · ESF", href: "https://europeansquash.com/events/", summary: "Europska prvenstva te juniorski i Masters turniri." },
  { label: "Kalendar PSA turnira", href: "https://www.psasquashtour.com/tournaments/", summary: "Profesionalni turniri s rasporedom po datumu i razini natjecanja." },
];

const calendar = esfSnapshot.parse(esf);
export const calendarDate = calendar.date;
export const tournaments = [...calendar.tournaments.map(event => ({
  ...event,
  checked: calendarDate,
  profile: event.name.startsWith("Croatian Junior Open") ? "/natjecanja/croatian-junior-open/"
    : event.name.startsWith("Croatian Masters") ? "/natjecanja/croatian-masters/" : undefined,
})), ...localTournaments.parse(local)].sort((a,b) => a.from.localeCompare(b.from));
// Evaluate on each calendar request, including in long-lived Workers.
function splitCalendar(day = zagrebDate(), rows) {
  if (rows) {
    const domestic = rows.filter(e=>e.group==="turniri").sort((a,b)=>a.from.localeCompare(b.from));
    return {
      active: domestic.filter(e=>e.to>=day),
      past: domestic.filter(e=>e.to<day).reverse(),
      international: rows.filter(e=>e.group!=="turniri" && e.to>=day),
    };
  }
  const events = tournaments.map(event => {
    if (event.name === "Croatian Junior Open 2027") return { ...event, city: "Zavrtnica 17, Zagreb", reza: true };
    if (event.name === "Croatian Masters Open 2027") return {
      ...event, city: "Zavrtnica 17, Zagreb", reza: true,
      note: "ESF navodi 4.–6. lipnja, a reza.hr 5.–7. lipnja. Provjeri termin prije prijave.",
    };
    return event;
  });
  const etc = international.find(e => e.city === "Gibraltar" && e.from === "2027-04-21");
  if (etc) events.push({ ...etc, reza: true, type: "Međunarodno natjecanje · " + etc.type });
  events.sort((a,b) => a.from.localeCompare(b.from));
  return {
    active: events.filter(e => e.to >= day),
    past: events.filter(e => e.to < day).reverse(),
    international: international.filter(e => e !== etc && e.to >= day),
  };
}
// A Worker can stay alive across midnight. Select events when rendering each homepage.
export function upcomingDomestic(now = new Date(), events = tournaments) {
  const day = zagrebDate(now);
  return events.filter(event => !event.cancelled && !event.abroad && (!event.group || event.group==="turniri") && event.from >= day)
    .sort((a,b) => a.from.localeCompare(b.from)).slice(0, 3);
}

const internationalGroups = [
  { id: "juniori", title: "Juniorski europski turniri", label: "Juniori" },
  { id: "masters", title: "Masters europski turniri", label: "Masters" },
  { id: "svijet", title: "Najvažniji međunarodni turniri", label: "Svijet" },
];
export function calendarForDay(day = zagrebDate(), rows) {
  const { active, past, international } = splitCalendar(day, rows);
  return [
  { id: "turniri", title: "Kalendar hrvatskog squasha", label: "Hrvatska", events: active, past },
  ...internationalGroups.map(group => ({
    ...group,
    events: international.filter(event => event.group === group.id)
      .sort((a,b) => a.from.localeCompare(b.from)),
  })),
  ];
}
export const calendarGroups = calendarForDay();
export const leagues = [
  { name: "Liga Zavrtnica", city: "Zagreb", href: hub },
  ...skvoshSnapshot.parse(skvosh).leagues
    .sort((a,b) => Number(a.href.endsWith("-zene")) - Number(b.href.endsWith("-zene")))
    .map(league => ({
    ...league, checked: skvosh.date, standings: `${league.href}/standings`, profile: "/natjecanja/liga-medimurje/",
    name: league.href.endsWith("-zene") ? league.name : "Liga Skvosh Klub Međimurje – muškarci",
  })),
  { name: "SQUASHer liga", city: "Brijest, Osijek", href: "https://www.squasher.hr/", standings: "https://www.squasher.hr/dashboard/league" },
];
