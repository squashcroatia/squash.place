# squash.place

Astro 6 static portal on Cloudflare Workers static assets, using Sanity Content Lake for published articles, courts and media. Existing ranking/calendar functionality and historic URL paths remain intact. No paid services or new projects required.

## Local development and checks

Node 22.12+; `npm ci`, `npm run dev`, `npm run build`, `node --test tests/*.test.js`, `node scripts/check-dist.mjs`.

The production dataset is public. Defaults are the existing project **lcj9mo6y**, dataset **production**, Studio https://squash-place.sanity.studio/ (app ID oqanb0vasn5d0kfazmpd8a). Optional environment variables: see .env.example. Public build needs no token. The code queries Sanity's official HTTP Query API, explicit pinned API version, published perspective and projection, without adding dependencies or exposing credentials. Sanity CDN renders images. Portable Text is rendered with a restricted, escaped serializer supporting standard blocks, links, lists and images.

An unsuccessful CMS fetch fails the build after retries; the last successful Cloudflare deployment stays available. It never silently restores an unpublished article from the legacy files. For **local-only** offline development, set SANITY_OFFLINE=1; this uses legacy articles and court data (no media/guide content). Do not set that variable in Cloudflare production.

## Editorial workflow

1. Open Studio and sign in. Select Article, Squash teren or Medijski izvor.
2. Add content; generate slug; specify category and publication date. For a tournament add eventDate, results, sources and photoGalleryUrl. Add an appropriate photo and alt text/credit only with usage rights.
3. Save as a draft. Verify facts and images, then publish. The twelve 2026 junior reports were published on 15 December 2026 at the owner's request, with public notes about incomplete or preliminary results.
4. For other editors, invite their Sanity accounts in the project's access settings using the least required editor role; check plan limits. Do not share passwords or tokens.

Important: the dataset is public. The frontend and search never project editorialNote, but any field on a published public document can be read through the Sanity API. Remove editorialNote before publishing; do not put secrets or confidential data in public documents. Draft preview is not implemented; use Studio to review drafts.

## Automatic publishing – one-time Cloudflare configuration

This repository preserves the existing static Workers asset deployment in wrangler.jsonc. A successful build retrieves the newest published content, rebuilds article/category pages, search data, homepage and sitemap. No code change is necessary for routine editorial work **after** the deploy hook is configured.

1. In Cloudflare dashboard > Workers & Pages > squash-place > Settings > Builds, confirm the Git repo and production branch are connected; use `npm run build` and the existing deploy command, normally `npx wrangler deploy`. Make sure Node 22.12+ is used.
2. Create a Workers Builds Deploy Hook for the production branch. Keep its URL private; possession of the URL can trigger builds.
3. In Sanity Manage > API > Webhooks, create a webhook for production with the private Cloudflare deploy hook URL, POST, triggers **Create, Update, Delete**, filter `_type in ["article", "court", "mediaSource"]`, projection `{_id,_type}`. Leave drafts and versions disabled. Delete covers unpublishing. Do not add a token to the public frontend.
4. Test on a preview branch / hook first using an approved temporary published record, verify a new build is triggered on publish, update and unpublish, then remove the temporary record. Use a separate temporary test record, not existing editorial content.

Docs: https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/ and https://www.sanity.io/docs/content-lake/webhooks.

This branch does not modify Cloudflare account settings or create a live hook. Indexing is authorized for the canonical production domain `https://squash.place` only. `public/robots.txt` allows crawling and advertises the canonical sitemap; the HTML permits indexing. Cloudflare Static Assets applies `public/_headers`: all `workers.dev` deployment and preview hosts receive `X-Robots-Tag: noindex, nofollow`; the custom production domain has no such header. Crawling preview URLs is allowed so crawlers can see their noindex header. After deployment, verify `robots.txt`, the HTML robots meta tag and response headers on both the custom domain and the workers.dev host. No design or content changes are involved.

## Migration and schema

23 legacy public articles, 18 existing directory records and 3 licensed legacy photo assets were migrated to Sanity; old files are retained for offline recovery. Squasher was already in the directory under Brijest and was updated rather than duplicated. Seven beginner guides and eleven media sources were created. Twelve junior reports were subsequently published with qualifications about the available results.

`node scripts/migrate.mjs` prints a read-only dry run; optionally supply SANITY_MIGRATION_TOKEN to include drafts. `SANITY_MIGRATION_TOKEN=...` in your private shell environment plus `node scripts/migrate.mjs --apply` creates only missing legacy documents (deterministic IDs and slug checks). Never put the token into a commit or a frontend variable. Already-existing documents are not overwritten. The old Croatian Junior Open report keeps its original slug; the separate results report has its own slug and a public qualification.

The hosted Studio remains the schema source of truth. Existing article, court, mediaSource fields are used without renaming. Legacy court contact labels and source URLs are retained in the description as separate lines (prefixes "Vrsta kontakta: " and "Izvor podataka: "); the frontend recognizes and displays them. The attempted schema extension was refused by the hosted Studio API; it has not been applied. Do not create a second Studio. If additional fields are required later, update the authoritative Studio schema first.

## Release checklist

- Run tests and the build; review a Cloudflare preview at desktop/mobile sizes, carousel controls, touch/swipe, search, article links, tables, media, directory and calendar/rankings.
- Verify licensed image credit, source and license links. Confirm that published article routes match the CMS and no drafts appear in the public build.
- Confirm the deploy hook and unpublish behavior using a non-production test.
- Merge only after successful preview and user review. Production deployment is controlled by the existing Cloudflare Git integration.

## Simplified public navigation

Junior Squash CMS articles appear under Hrvatska on the public portal (the CMS category is kept for editorial use); old /juniori/ redirects to /hrvatska/. Ranking and calendar share Natjecanja. Beginners includes the live, shared court-directory component; the old standalone directory and article URLs remain available. The homepage excludes evergreen guides and orders news by displayed event/publication date. Media shows sources and descriptions, not payment badges.
