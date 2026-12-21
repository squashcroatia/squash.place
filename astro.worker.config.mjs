import { defineConfig, sessionDrivers } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
const production = process.env.SQUASH_BUILD === "production";

// The Worker reads the public, published perspective on each editorial request.
// The offline editor and its static smoke tests keep their own output directory.
export default defineConfig({
  site: production ? "https://squash.place" : "https://squash-place.squashcroatia.workers.dev",
  output: "server",
  outDir: production ? "./production-dist" : "./worker-dist",
  adapter: cloudflare({
    configPath: production ? "./wrangler.production.jsonc" : "./wrangler.jsonc",
    imageService: "passthrough", prerenderEnvironment: "node"
  }),
  session: { driver: sessionDrivers.lruCache({ max: 1 }) },
  vite: {
    // Keep editorial previews entirely out of the production artifact.
    plugins: production ? [{
      name:"exclude-guide-preview", enforce:"pre",
      load(id) { if (id.endsWith("/guide-preview.json")) return "{}"; }
    }] : [],
    define: {
    "import.meta.env.PORTAL_LIVE": "true",
    __SQUASH_PRODUCTION__: JSON.stringify(production),
  } },
});
