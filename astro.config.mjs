import { defineConfig } from "astro/config";

// Samo postavljanje adrese ne uključuje indeksiranje testnog izdanja.
export default defineConfig({
  vite: { build: { rollupOptions: { external: ["cloudflare:workers"] } }, define: { "import.meta.env.PORTAL_LIVE": "false" } },
  site: process.env.SITE_URL || "https://squash.place",
  integrations: [{
    name: "test-sitemap",
    hooks: {
      "astro:build:done": async ({dir,pages}) => {
        const { writeFile } = await import("node:fs/promises");
        const urls = pages.map(page => page.pathname.replace(/^\//,""))
          .filter(path => !/^(404|media-clanci|pretraga)(\/|\.html|$)/.test(path) && !path.includes(".json"))
          .map(path => new URL("/" + path, process.env.SITE_URL || "https://squash.place").href);
        const content = [...new Set(urls)].sort().map(url => "<url><loc>" + url.replaceAll("&","&amp;") + "</loc></url>");
        await writeFile(new URL("sitemap.xml",dir), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + content.join("\n") + "\n</urlset>\n");
      }
    }
  }],
});
