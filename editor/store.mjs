import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { z } from "astro/zod";
import { loadArticles } from "../src/articles.js";
import { articleSources, articleTags, orderedResults } from "../src/news-format.js";
import { buildTestSite, projectRoot } from "./build.mjs";

export class EditorError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const section = z.enum(["hrvatska", "svijet"]);
const draft = z.object({
  section,
  slug: z.string().max(145),
  title: z.string().max(400),
  summary: z.string().max(5000),
  date: z.string().max(10),
  photoId: z.string().max(150),
  featured: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(500)).optional(),
  paragraphs: z.array(z.string().max(50_000)).max(500),
  sources: z.array(z.object({name: z.string().max(500), url: z.string().max(2000)})).max(70),
  gallery: z.string().max(2000).optional(),
});
const shortText = z.string().trim().min(1).max(500);
const upload = z.object({
  image: z.base64(),
  alt: shortText, caption: shortText, author: shortText, license: shortText,
  source: z.url({ protocol: /^https$/ }).optional(),
  licenseUrl: z.url({ protocol: /^https$/ }).optional(),
  focusX: z.int().min(0).max(100),
  focusY: z.int().min(0).max(100),
  permissionConfirmed: z.literal(true),
});
const json = data => JSON.stringify(data, null, 2) + "\n";
const contentFile = id => `src/content/${id}.json`;
const stateFile = ".editor-data/state.json";
const empty = { drafts: {}, versions: [], pending: {} };
const own = (obj, key) => Object.hasOwn(obj, key);

async function preparePhoto(raw, uploads) {
  const valid = upload.safeParse(raw);
  if (!valid.success) throw new EditorError("Provjerite fotografiju, obvezna polja, poveznice i potvrdu prava korištenja.");
  const {image, ...credit} = valid.data;
  const bytes = Buffer.from(image, "base64");
  if (bytes.length > 10 * 1024 * 1024) throw new EditorError("Fotografija smije imati najviše 10 MB.");
  const id = "foto-" + randomUUID();
  await mkdir(uploads, {recursive: true});
  try {
    const input = sharp(bytes, {limitInputPixels: 40_000_000});
    const {format, pages} = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || pages > 1) throw new Error();
    const converted = input.rotate().resize({width: 1920, height: 1920, fit: "inside", withoutEnlargement: true});
    const {width, height} = await converted.webp({quality: 84}).toFile(join(uploads, id + ".webp"));
    const photo = {...credit, width, height, src: `/photos/${id}.webp`};
    if (width > 480) {
      await input.clone().resize({width:480}).webp({quality:78}).toFile(join(uploads, id + "-480.webp"));
      photo.preview480 = `/photos/${id}-480.webp`;
    }
    return {id,photo};
  } catch {
    throw new EditorError("Odaberite ispravnu fotografiju JPEG, PNG ili WebP do 40 megapiksela.");
  }
}

export function createStore({root = projectRoot, build = buildTestSite} = {}) {
  const uploads = join(root, ".editor-data/uploads");
  async function snapshot() {
    const get = path => readFile(join(root, path), "utf8");
    const files = await Promise.all([
      ...["hrvatska", "svijet", "photos"].map(id => get(contentFile(id))),
      get(stateFile).catch(e => { if (e.code === "ENOENT") return json(empty); throw e; }),
    ]);
    const revision = createHash("sha256").update(JSON.stringify(files)).digest("hex");
    const [hrvatska, svijet, photos, state] = files.map(file => JSON.parse(file));
    return {sections: {hrvatska, svijet}, photos, state, revision};
  }
  async function current() {
    const {sections,photos,state,revision} = await snapshot();
    const articles = Object.entries(sections).flatMap(([section, list]) => list.map(item => ({...item, section})));
    return {revision, articles, photos: {...photos, ...state.pending}, drafts: state.drafts, versions: state.versions};
  }
  async function image(id) {
    const {photos, state} = await snapshot();
    const pending = own(state.pending, id);
    const photo = pending ? state.pending[id] : own(photos, id) && photos[id];
    if (!photo) throw new EditorError("Slika nije pronađena.", 404);
    if (photo.illustration && /^[a-z0-9-]+$/.test(photo.illustration)) {
      return readFile(join(root, "src/assets", photo.illustration + ".webp"));
    }
    if (!/^\/photos\/[\w-]+\.webp$/.test(photo.src)) throw new EditorError("Slika nije dostupna.", 404);
    return readFile(pending ? join(uploads, id + ".webp") : join(root, "public", photo.src));
  }
  async function change(action, data) {
    const {sections, photos, state, revision} = await snapshot();
    const checkRevision = async () => {
      if ((await snapshot()).revision !== data.revision) {
        throw new EditorError("Sadržaj je promijenjen u drugom prozoru. Kopirajte izmjene i osvježite uredništvo.", 409);
      }
    };
    if (revision !== data.revision) await checkRevision();
    const saveState = async () => {
      const temp = join(root, ".editor-data", randomUUID() + ".tmp");
      await mkdir(join(root, ".editor-data"), {recursive: true});
      await writeFile(temp, json(state), {flag: "wx"});
      await checkRevision();
      await rename(temp, join(root, stateFile));
    };

    if (action === "photo") {
      const {id,photo} = await preparePhoto(data.photo, uploads);
      state.pending[id] = photo;
      await saveState();
      return id;
    }
    const input = draft.safeParse(data.article);
    if (!input.success) throw new EditorError("Provjerite duljinu i sadržaj polja članka.");
    const {section: target, ...value} = input.data;
    const key = data.key || "_" + randomUUID();
    if (typeof key !== "string" || !/^(_[a-f0-9-]{36}|[a-z0-9-]+)$/.test(key)) throw new EditorError("Neispravan ključ članka.");
    const originalSection = Object.keys(sections).find(id => sections[id].some(item => item.slug === key));
    const original = sections[originalSection]?.find(item => item.slug === key);
    if (!original && !key.startsWith("_")) throw new EditorError("Članak nije pronađen.", 404);
    if (original && key !== value.slug) throw new EditorError("Adresa postojećeg članka ostaje ista.");
    const history = (id, article, label) => {
      state.versions.unshift({key: id, article, label, at: new Date().toISOString()});
    };
    if (original && !state.versions.some(v => v.key === key)) {
      history(key, {...original, section: originalSection}, "Izvorna verzija");
    }
    if (action === "draft") {
      state.drafts[key] = input.data;
      history(key, input.data, "Skica");
      await saveState();
      return key;
    }
    if (action !== "apply") throw new EditorError("Nepoznata radnja.");
    if (!value.title.trim() || !value.summary.trim() || !value.paragraphs.length || !value.date) {
      throw new EditorError("Unesite naslov, sažetak, tekst i datum.");
    }
    if (!value.sources.length) throw new EditorError("Dodajte barem jedan izvor.");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.slug)) throw new EditorError("Adresa može sadržavati mala slova bez dijakritika, brojke i crtice.");
    if (!original && Object.values(sections).flat().some(item => item.slug === value.slug)) {
      throw new EditorError("Adresa je zauzeta. Za novi članak odaberite drugu adresu.");
    }
    const item = {...original, ...value};
    item.tags = articleTags(item);
    item.results = orderedResults(item.results);
    item.sources = articleSources(item.sources);
    if (!item.sources.length) throw new EditorError("Dodajte konačni poredak ili drugi relevantan izvor umjesto popisa prijavljenih ili pojedinačne stranice igrača.");
    if (!value.gallery) delete item.gallery;
    if (!item.featured) delete item.featured;
    if (item.featured) {
      for (const [section, list] of Object.entries(sections)) {
        const previous = list.find(entry => entry.featured && entry.slug !== key);
        if (previous) {
          history(previous.slug, {...previous, section}, "Prije promjene naslovnice");
          delete previous.featured;
        }
      }
    }
    if (originalSection === target) {
      sections[target][sections[target].indexOf(original)] = item;
    } else {
      if (original) sections[originalSection] = sections[originalSection].filter(entry => entry.slug !== key);
      sections[target].unshift(item);
    }
    const files = {};
    if (own(state.pending, item.photoId)) {
      const photo = state.pending[item.photoId];
      photos[item.photoId] = photo;
      delete state.pending[item.photoId];
      files[contentFile("photos")] = json(photos);
      for (const src of [photo.src, photo.preview480].filter(Boolean)) {
        const name = src.split("/").pop();
        files["public" + src] = await readFile(join(uploads, name));
      }
    }
    try { loadArticles(sections, photos); }
    catch {
      throw new EditorError("Podaci članka nisu valjani. Provjerite datum, adresu, fotografiju, izvore i rubriku.");
    }
    for (const [id, list] of Object.entries(sections)) files[contentFile(id)] = json(list);
    for (const version of state.versions) if (version.key === key) version.key = item.slug;
    delete state.drafts[key];
    history(item.slug, {...item, section: target}, "Testno izdanje");
    files[stateFile] = json(state);
    await build({root, files, beforeCommit: checkRevision});
    return item.slug;
  }
  return {current, change, image};
}
