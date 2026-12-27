import assert from "node:assert/strict";
import { leagueConfig } from "../src/league-config.js";

// Inspect the original HTML too: CSP can block an injected script before any request.
export function checkAdminResponse(headers, html, live = true) {
  const {leagueOrigin:database}=leagueConfig(live);
  const cache = headers.get("cache-control")?.toLowerCase().split(/\s*,\s*/) ?? [];
  for (const directive of ["private", "no-store", "no-transform"]) {
    assert.ok(cache.includes(directive), "Missing Cache-Control directive: " + directive);
  }
  assert.ok(!cache.includes("public"));
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.match(headers.get("x-robots-tag") ?? "", /\bnoindex\b/i);
  assert.equal(headers.get("content-security-policy"),
    "default-src 'self'; connect-src 'self' " + database +
    "; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'");
  assert.doesNotMatch(html, /cloudflareinsights\.com|data-cf-beacon|\/cdn-cgi\/rum\b/i);
}
