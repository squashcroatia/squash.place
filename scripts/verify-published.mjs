// node scripts/verify-published.mjs https://squash-place.squashcroatia.workers.dev [--migration]
import { readFile } from "node:fs/promises";
import { parse as parsePath } from "node:path";
import { parse } from "parse5";
import { orderedResults } from "../src/news-format.js";
import portfolio from "../src/content/sanity-catalog.json" with {type:"json"};
import photos from "../src/content/photos.json" with {type:"json"};
import publishedCovers from "../src/content/published-covers.json" with {type:"json"};

const [target, ...flags] = process.argv.slice(2);
const migration = flags.includes("--migration");
import {firstVisit,topicFor,guideURL} from "../src/guides.js";
const guide = "squash-za-pocetnike";
const failures = [];

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: "manual" });
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error(`${url.pathname} HTTP ${response.status}`);
  }
  return response;
}

async function published() {
  const url = new URL("https://lcj9mo6y.api.sanity.io/v2026-12-15/data/query/production");
  url.searchParams.set("perspective", "published");
  url.searchParams.set("query", `*[_type == "article"]{
    _id, title, publishedAt, results[]{player,division,placement},
    "slug": coalesce(slug.current,"clanak-"+_id), "image": mainImage.asset->{_id,originalFilename}
  }`);
  const { result } = await (await get(url)).json();
  if (!result?.length) throw new Error("Sanity nije vratio objavljene članke.");
  return result;
}

async function checkMigration(bySlug) {
  let count = 0;
  for (const name of ["hrvatska", "svijet", "sanity-news"]) {
    const file = new URL(`../src/content/${name}.json`, import.meta.url);
    for (const { slug, photoId } of JSON.parse(await readFile(file, "utf8"))) {
      count++;
      const article = bySlug.get(slug);
      const filename = article?.image?.originalFilename;
      if (!article) failures.push(`${slug} — članak nedostaje u Sanityju`);
      else if (!filename || parsePath(filename).name !== photoId) {
        failures.push(`${slug} — očekivana slika ${photoId}, pronađeno ${filename ?? "bez slike"}`);
      }
    }
  }
  return count;
}

function find(node, tag, predicate = () => true) {
  if (node?.tagName === tag && predicate(node)) return node;
  for (const child of node?.childNodes ?? []) {
    const found = find(child, tag, predicate);
    if (found) return found;
  }
}

const attr = (node, name) => node?.attrs.find(a => a.name === name)?.value;
const text = node => node?.value ?? (node?.childNodes ?? []).map(text).join("");
const normalize = value => String(value ?? "").replace(/\s+/g, " ").trim().normalize("NFC");

async function checkStory(url, { title, image, publishedAt, results, slug }) {
  const html = parse(await (await get(url)).text());
  const story = find(find(html, "main"), "article");
  if (/testn[oa] (?:izdanje|stranica)|samo za test/i.test(normalize(text(find(html, "body"))))) {
    failures.push(`${url.pathname} — vidljiva oznaka probnog izdanja`);
  }
  if (slug !== guide && !topicFor(slug) && publishedAt && attr(find(story, "time"), "datetime") !== publishedAt.slice(0, 10)) {
    failures.push(`${url.pathname} — neispravan datum objave`);
  }
  if (results?.length) {
    const table = find(story, "table", el => text(find(el, "caption")) === "Hrvatski rezultati");
    const rows = find(table, "tbody")?.childNodes.filter(el => el.tagName === "tr") ?? [];
    const actual = rows.map(row => row.childNodes.filter(el => ["th","td"].includes(el.tagName)).map(el => normalize(text(el))));
    const expected = orderedResults(results).map(row => [row.player, row.division, row.placement].map(normalize));
    if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push(`${url.pathname} — pogrešna tablica rezultata`);
  }
  const heading = text(find(story, "h1"));
  if (!heading || normalize(heading) !== normalize(title)) failures.push(`${url.pathname} — netočan naslov h1`);
  const canonical = attr(find(html, "link", el => attr(el, "rel") === "canonical"), "href");
  if (canonical && new URL(canonical, url).pathname !== url.pathname) {
    failures.push(`${url.pathname} — pogrešna kanonska adresa ${canonical}`);
  }
  // Provjeri naslovnu fotografiju, ne sliku iz povezanog članka ili metapodataka.
  const src = attr(find(find(story, "figure"), "img"), "src");
  const key = Object.keys(portfolio).find(k=>portfolio[k]===image?._id);
  const ref = photos[key]?.previewOnly && publishedCovers[slug]!==key
    ? portfolio[photos[key].fallback] : image?._id;
  const asset = ref?.match(/^image-([\w]+-\d+x\d+)-(\w+)$/);
  const expected = asset && `https://cdn.sanity.io/images/lcj9mo6y/production/${asset[1]}.${asset[2]}`;
  if (topicFor(slug) && !image) return;
  if (!expected || !src || new URL(src, url).href.split(/[?#]/)[0] !== expected) {
    failures.push(`${url.pathname} — naslovna slika ne odgovara Sanityju (${image?.originalFilename ?? "bez slike"})`);
  }
}

async function verify() {
  if (!URL.canParse(target) || flags.some(flag => flag !== "--migration")) {
    throw new Error("Uporaba: node scripts/verify-published.mjs URL [--migration]");
  }
  const base = new URL(target);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
    throw new Error("Potreban je javni HTTP(S) URL bez vjerodajnica.");
  }
  const redirects = await readFile(new URL("../public/_redirects", import.meta.url), "utf8");
  const archived = new Set([...redirects.matchAll(/^\/vijesti\/([^/\s]+)\/\s+\/za-pocetnike\/\s+301\b/gm)].map(m => m[1]));
  const [articles, search] = await Promise.all([
    published(), get(new URL("/pretraga.json", base)).then(response => response.json()),
  ]);
  if (!Array.isArray(search)) throw new Error("Neispravan indeks pretrage.");
  const bySlug = new Map();
  const routes = new Map();
  for (const article of articles) {
    const { slug, _id } = article;
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || bySlug.has(slug)) {
      failures.push(`${_id} — neispravna ili dvostruka adresa ${slug}`);
      continue;
    }
    bySlug.set(slug, article);
    const topic=topicFor(slug);
    if (topic) {routes.set(guideURL(topic.slug),article);continue;}
    if (slug===guide && base.hostname!=="squash.place") Object.assign(article,firstVisit(article));
    if (!archived.has(slug)) routes.set(slug === guide ? "/za-pocetnike/" : `/vijesti/${slug}/`, article);
  }
  if (!bySlug.has(guide)) failures.push("Nedostaje objavljeni vodič za početnike.");
  const migrated = migration ? await checkMigration(bySlug) : 0;
  const indexed = new Set();
  for (const { href, title } of search) {
    if (!routes.has(href) && href !== "/za-pocetnike/" && !href?.startsWith("/vijesti/")) continue;
    const article = routes.get(href);
    if (!article) failures.push(`${href} — nepoznata adresa u pretrazi`);
    else if (normalize(title) !== normalize(article.title)) failures.push(`${href} — različit naslov u pretrazi`);
    if (indexed.has(href)) failures.push(`${href} — duplikat u pretrazi`);
    indexed.add(href);
  }
  // Tri radnika dijele jedan iterator, bez pokretanja svih HTTP zahtjeva odjednom.
  const tasks = routes.entries();
  async function worker() {
    for (const [path, article] of tasks) {
      if (!indexed.has(path)) failures.push(`${path} — nedostaje u pretrazi`);
      try {
        await checkStory(new URL(path, base), article);
      } catch (error) {
        failures.push(error.message.startsWith(path) ? error.message : `${path} — ${error.message}`);
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  console.log(`Članci u Sanityju: ${articles.length} | Stranice: ${routes.size} | Pretraga: ${indexed.size}` +
    (migration ? ` | Izvorne naslovnice: ${migrated}` : "") + ` | Pogreške: ${failures.length}`);
  if (failures.length) {
    for (const failure of failures.slice(0, 12)) console.error(failure);
    process.exitCode = 1;
  }
}

verify().catch(error => {
  console.error(error.message, error.cause?.code ?? "");
  process.exitCode = 1;
});
