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
const today = zagrebDate();
const domestic = tournaments.filter(event => event.to >= today);
export const upcoming = domestic.filter(event => !event.cancelled);

const internationalGroups = [
  { id: "juniori", title: "Juniorski europski turniri", label: "Juniori" },
  { id: "masters", title: "Masters europski turniri", label: "Masters" },
  { id: "svijet", title: "Najvažniji međunarodni turniri", label: "Svijet" },
];
export const calendarGroups = [
  { id: "turniri", title: "Turniri u Hrvatskoj", label: "Hrvatska", events: domestic },
  ...internationalGroups.map(group => ({
    ...group,
    events: international.filter(event => event.group === group.id && event.to >= today)
      .sort((a,b) => a.from.localeCompare(b.from)),
  })),
];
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
