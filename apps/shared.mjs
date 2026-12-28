import base from "../astro.worker.config.mjs";
import cloudflare from "@astrojs/cloudflare";
import {readdirSync} from "node:fs";
import {resolve} from "node:path";

// Both projects use the same source pages as the legacy build during migration.
export function project(app) {
  const live = process.env.SQUASH_BUILD === "production";
  const dir = "apps/"+app;
  const routes = {
    name: "squash-routes",
    hooks: {
      "astro:config:setup"({injectRoute}) {
        // Keep aliases routable so middleware can redirect or rewrite before the assets fallback.
        injectRoute({pattern: app==="liga" ? "/[...path]" : "/lige/zavrtnica/admin",entrypoint:resolve("apps/fallback.astro")});
        for (const file of readdirSync("src/pages",{recursive:true,withFileTypes:true})) {
          if (!file.isFile() || !/\.(astro|js)$/.test(file.name)) continue;
          const path = resolve(file.parentPath,file.name);
          const page = path.slice(resolve("src/pages").length).replaceAll("\\","/");
          const league = page.startsWith("/lige/zavrtnica");
          if (league !== (app==="liga") && !["/404.astro","/pretraga.json.js"].includes(page)) continue;
          injectRoute({pattern:page.replace(/\.(astro|js)$/,"").replace(/\/index$/,"/"),entrypoint:path});
        }
      }
    }
  };
  return {
    ...base,
    site: live ? base.site : "https://squash-portal-staging.squashcroatia.workers.dev",
    srcDir: "./"+dir+"/src",
    outDir: "./split-dist/"+app+(live?"-production":"-staging"),
    cacheDir: "./node_modules/.astro-"+app,
    integrations:[routes],
    adapter:cloudflare({configPath:"./"+dir+(live?"/wrangler.production.jsonc":"/wrangler.jsonc"),
      imageService:"passthrough",prerenderEnvironment:"node"}),
    vite:{...base.vite,define:{...base.vite.define,__SPLIT_APP__:true}}
  };
}
