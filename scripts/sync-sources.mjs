import { parse } from "parse5";
import { zagrebDate } from "../src/feed-schema.js";

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

// Učitavaju se samo javni izvori određeni u nastavku. Preusmjeravanja nisu dopuštena.
async function load(url, now, type = "text/html") {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: "error" });
  ensure(response.ok, `HTTP ${response.status} · ${url}`);
  const mime = response.headers.get("content-type")?.split(";")[0];
  ensure(mime === type, `Neočekivani format · ${url}`);
  const when = Date.parse(response.headers.get("date"));
  ensure(Number.isFinite(when) && Math.abs(when - now) < 86400000, `Nevažeći ili zastarjeli odgovor · ${url}`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    ensure(size <= 6_000_000, "Odgovor je prevelik.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function player(row) {
  return {
    rank: row["World Ranking"],
    name: row.Name === "Franka Vidovic" ? "Franka Vidović" : row.Name,
    country: row.Country, change: row["World Ranking Change"],
    points: row["Average Points"], photo: row.Picture,
  };
}

export async function fetchPsa(now, get = load) {
  const [male, female] = await Promise.all(["male", "female"].map(async gender => {
    const rows = JSON.parse(await get(`https://psa-api.ptsportsuite.com/rankedplayers/${gender}`, now, "application/json"));
    ensure(Array.isArray(rows) && rows.length >= 100 && rows.every(r => r.Gender?.toLowerCase() === gender),
      "PSA nije vratio potpunu ljestvicu očekivane kategorije.");
    return rows;
  }));
  return {
    date: zagrebDate(now),
    men: male.slice(0, 20).map(player),
    women: female.slice(0, 20).map(player),
    croatianPlayers: [...male, ...female].filter(r => r.Country === "CRO")
      .map(row => ({ ...player(row), gender: row.Gender.toLowerCase() })),
  };
}

const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value;
function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}
function text(node) {
  if (["style", "script", "noscript"].includes(node.tagName)) return "";
  if (node.nodeName === "#text") return node.value;
  return (node.childNodes ?? []).map(text).join(" ").replace(/\s+/gu, " ").trim();
}

function eventLinks(markup) {
  const links = new Map();
  let active = false;
  let past = false;
  for (const node of elements(parse(markup))) {
    if (node.tagName === "h2") {
      if (text(node) === "Upcoming Events") active = true;
      if (text(node) === "Past Events") { past = true; break; }
    }
    if (!active || !attribute(node, "data-post-id")) continue;
    const anchors = [...elements(node)].filter(item => item.tagName === "a");
    if (!anchors.some(a => text(a) === "Croatia")) continue;
    const link = anchors.map(a => attribute(a, "href")).find(href =>
      /^https:\/\/europeansquash\.com\/event\/[a-z\d-]+\/$/.test(href));
    ensure(link, "ESF je vratio hrvatski događaj bez službene poveznice.");
    links.set(link, text(node));
  }
  ensure(past && links.size && links.size <= 40, "Popis hrvatskih turnira ESF-a je prazan ili nepotpun.");
  return links;
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function date(raw) {
  const match = /^(\d{1,2}) ([A-Z][a-z]{2}),? (\d{4})$/.exec(raw);
  ensure(match && months.includes(match[2]), "Izvor je promijenio oblik datuma.");
  return [match[3], String(months.indexOf(match[2]) + 1).padStart(2, "0"), match[1].padStart(2, "0")].join("-");
}

function tournament(markup, href, listing) {
  const article = [...elements(parse(markup))].find(n => attribute(n, "data-elementor-type") === "single-post");
  ensure(article, "Nedostaju pojedinosti turnira ESF-a.");
  const heading = [...elements(article)].find(n => n.tagName === "h2");
  const content = text(article).split("You may also be interested in")[0];
  const info = /Event Details City (.+?) Country Croatia Category (.*?) Start Date (.+?) End Date (.+?) Website/.exec(content);
  ensure(info && heading, "Nepotpuni detalji turnira ESF-a ili promijenjena država.");
  const [, city, category, start, end] = info;
  const title = text(heading);
  ensure(listing.includes(title), "Naziv turnira ne odgovara popisu ESF-a.");
  const discipline = /Junior circuit/i.test(content) ? "Juniorski turnir" :
    /Masters/i.test(content) ? "Masters turnir" : "Turnir";
  const cancelled = /cancell?ed/i.test(content + " " + listing);
  return {
    name: title.replace(/^Croatian Masters (\d{4}) \(MO\)$/, "Croatian Masters Open $1"),
    city, type: `${discipline} · ESF ${category}`,
    from: date(start), to: date(end),
    tentative: !cancelled && /provisional|subject to a final decision|postponed/i.test(content),
    ...(cancelled && { cancelled: true }), href,
  };
}

export async function fetchEsf(now, get = load) {
  const links = eventLinks(await get("https://europeansquash.com/events/", now));
  const tournaments = [];
  for (const [href, listing] of links) {
    tournaments.push(tournament(await get(href, now), href, listing));
  }
  return { date: zagrebDate(now), tournaments: tournaments.sort((a,b) => a.from.localeCompare(b.from)) };
}

export async function fetchSkvosh(now, get = load) {
  const leagues = [];
  for (const women of [false, true]) {
    const href = "https://skvosh.in/competitions/liga-skvosh-klub-medimurje" + (women ? "-zene" : "");
    const heading = [...elements(parse(await get(href, now)))].find(node => node.tagName === "h1");
    const title = "Liga Skvosh Klub Međimurje" + (women ? " - Žene" : "");
    ensure(heading && text(heading) === title, "Naziv lige ne odgovara službenom izvoru.");
    const dates = /Čakovec, HR • (\d{1,2} \w{3} \d{4}) [–-] (\d{1,2} \w{3} \d{4})/.exec(text(heading.parentNode));
    ensure(dates, "Nedostaje sezona lige u Čakovcu.");
    leagues.push({
      name: title.replace(" - Žene", " – žene"), city: "Čakovec",
      from: date(dates[1]), to: date(dates[2]), href,
    });
  }
  return { date: zagrebDate(now), leagues };
}
