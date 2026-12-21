import { readFile, rename, writeFile, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { psaSnapshot, esfSnapshot, skvoshSnapshot, zagrebDate } from "../src/feed-schema.js";
import { fetchPsa, fetchEsf, fetchSkvosh } from "./sync-sources.mjs";

export const sources = [
  { title: "PSA", file: "psa-rankings.json", schema: psaSnapshot, fetch: fetchPsa },
  { title: "ESF", file: "esf-tournaments.json", schema: esfSnapshot, fetch: fetchEsf },
  { title: "Skvosh", file: "skvosh-leagues.json", schema: skvoshSnapshot, fetch: fetchSkvosh },
];

function validateUpdate(previous, next, today) {
  if (next.date < previous.date || next.date !== today) throw new Error("Zastarjelo ili buduće izdanje.");
  if (previous.tournaments?.some(event =>
    event.to >= today && !event.cancelled && !next.tournaments.some(item => item.href === event.href)
  )) throw new Error("S popisa ESF-a nedostaje najavljeni turnir. Potrebna je provjera.");
  if (previous.leagues?.some(league =>
    next.leagues.some(item => item.href === league.href && item.from < league.from)
  )) throw new Error("Ponuđena je starija sezona lige.");
}

// Isti direktorij i atomska zamjena osiguravaju da Astro uvijek pročita potpun JSON.
async function replace(path, original, data) {
  const temp = path + "." + randomUUID() + ".tmp";
  await writeFile(temp, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
  try {
    if (await readFile(path, "utf8") !== original) throw new Error("Podaci su u međuvremenu izmijenjeni.");
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}

export async function syncSource(source, {
  ifDue = false, now = new Date(), directory = fileURLToPath(new URL("../src/content/", import.meta.url)),
} = {}) {
  const today = zagrebDate(now);
  const path = join(directory, source.file);
  const original = await readFile(path, "utf8");
  const previous = source.schema.parse(JSON.parse(original));
  if (ifDue && previous.date === today) return "Već provjereno danas.";
  const next = source.schema.parse(await source.fetch(now));
  validateUpdate(previous, next, today);
  if (JSON.stringify(previous) === JSON.stringify(next)) return "Bez promjena.";
  await replace(path, original, next);
  return "Ažurirano.";
}

export async function syncAll(options = {}) {
  return Promise.all(sources.map(async source => {
    try {
      const message = await syncSource(source, options);
      return { title: source.title, ok: true, changed: message === "Ažurirano.", message };
    } catch (error) {
      return { title: source.title, ok: false, changed: false, message: error.message.slice(0, 400) };
    }
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ifDue = process.argv.includes("--if-due");
  const results = await syncAll({ ifDue });
  for (const result of results) {
    if (result.ok) console.log(result.title, result.message);
    else console.warn(result.title, "Uvoz nije uspio. Zadržani su postojeći podaci.", result.message);
  }
  if (!ifDue && results.some(result => !result.ok)) process.exitCode = 1;
}
