import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4337";
export default defineConfig({
  testDir: "./tests",
  timeout: 60000,
  use: {
    baseURL,
    channel: process.env.CHROME_CHANNEL || "chrome",
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4337",
    url: baseURL,
    env: { ASTRO_TELEMETRY_DISABLED: "1" },
    timeout: 60000,
  },
});
