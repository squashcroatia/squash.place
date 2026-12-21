import { z } from "astro/zod";
import { articleSources, articleTags, orderedResults } from "./news-format.js";
import hrvatska from "./content/hrvatska.json" with { type: "json" };
import svijet from "./content/svijet.json" with { type: "json" };
import photoData from "./content/photos.json" with { type: "json" };
import imported from "./content/sanity-news.json" with { type: "json" };

export const categories = [
  { name: "Hrvatska", slug: "hrvatska" },
  { name: "Svijet", slug: "svijet" },
];

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const photoPath = z.string().regex(/^\/photos\/[\w.-]+\.\w+$/);
const position = z.int().min(0).max(100).optional();
const credits = {
  alt: text, caption: text, author: text,
  width: z.int().positive(), height: z.int().positive(),
  focusX: position, focusY: position,
};
const archivePhoto = z.strictObject({
  ...credits, src: photoPath, preview480: photoPath.optional(),
  source: z.httpUrl().optional(), license: text, licenseUrl: z.httpUrl().optional(),
  permissionConfirmed: z.literal(true).optional(),
}).refine(photo => photo.permissionConfirmed || (photo.licenseUrl && photo.source), "Nedostaje dokaz prava na uporabu.");
const illustration = z.strictObject({ illustration: slug, alt: text });
const externalPreview = z.strictObject({
  ...credits, src: z.url({protocol: /^https$/}), source: z.httpUrl(), previewOnly: z.literal(true),
  fallback: slug,
});
const catalog = z.record(slug, z.union([archivePhoto, illustration, externalPreview]));
export const photos = catalog.parse(photoData);

const articleList = z.array(z.strictObject({
  slug, date: z.iso.date(), title: text, summary: text,
  paragraphs: z.array(text).min(1),
  tags: z.array(text).optional(),
  results: z.array(z.strictObject({player:text,division:text,placement:text})).optional(),
  sources: z.array(z.strictObject({ name: text, url: z.httpUrl() })).min(1),
  photoId: slug, featured: z.boolean().optional(), gallery: z.httpUrl().optional(),
})).min(1);
const dateFormat = new Intl.DateTimeFormat("hr-HR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export function loadArticles(data, images = photoData) {
  const sections = z.object({ hrvatska: articleList, svijet: articleList }).parse(data);
  const registry = images === photoData ? photos : catalog.parse(images);
  const slugs = new Set();
  let featuredSlug;
  const articles = categories.flatMap(({ name, slug }) =>
    sections[slug].map(({ photoId, featured, ...article }) => {
      if (slugs.has(article.slug)) throw new Error(`Duplikat adrese članka: /vijesti/${article.slug}/`);
      slugs.add(article.slug);
      if (featured) {
        if (featuredSlug) throw new Error(`Dva istaknuta članka: ${featuredSlug}, ${article.slug}`);
        featuredSlug = article.slug;
      }
      const photo = registry[photoId];
      if (!Object.hasOwn(registry, photoId)) throw new Error(`Nepoznata fotografija: ${photoId}`);
      if (photo.previewOnly && (!Object.hasOwn(registry, photo.fallback) || registry[photo.fallback].previewOnly)) {
        throw new Error(`Nedostaje lokalna zamjenska slika za ${photoId}`);
      }
      return {
        ...article, tags:articleTags(article), results:orderedResults(article.results), sources:articleSources(article.sources), category: name, section: slug, photo, featured,
        dateLabel: dateFormat.format(new Date(article.date)),
        minutes: Math.ceil(article.paragraphs.join(" ").split(/\s+/).length / 150),
      };
    }),
  ).sort((a, b) => b.date.localeCompare(a.date));
  return { articles, lead: articles.find(({ slug }) => slug === featuredSlug) ?? articles.at(0) };
}

const local = loadArticles({hrvatska, svijet});
const known = new Set(local.articles.map(item => item.slug));
const extra = imported.filter(item => item.category === "Junior Squash").map(item => {
  if (known.has(item.slug) || !photos[item.photoId]) throw new Error("Provjeri uvezenu vijest " + item.slug);
  known.add(item.slug);
  return {
    ...item, tags:articleTags(item), results:orderedResults(item.results), sources:articleSources(item.sources), category: "Juniori", section: "juniori",
    photo: photos[item.photoId], dateLabel: dateFormat.format(new Date(item.date)),
    minutes: Math.ceil(item.paragraphs.join(" ").split(/\s+/).length / 150),
  };
});
export const articles = [...local.articles, ...extra].sort((a,b) => b.date.localeCompare(a.date));
export const lead = articles[0];
