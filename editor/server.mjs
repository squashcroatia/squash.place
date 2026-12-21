import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { projectRoot } from "./build.mjs";
import { createStore, EditorError } from "./store.mjs";

const fonts = "node_modules/@fontsource-variable/inter/files/inter-";
const assets = new Map([
  ["/", ["editor/index.html", "text/html; charset=utf-8"]],
  ["/app.css", ["editor/app.css", "text/css; charset=utf-8"]],
  ["/app.js", ["editor/app.js", "text/javascript; charset=utf-8"]],
  ["/turniri", ["editor/turniri.html", "text/html; charset=utf-8"]],
  ["/turniri.js", ["editor/turniri.js", "text/javascript; charset=utf-8"]],
  ["/turniri.css", ["editor/turniri.css", "text/css; charset=utf-8"]],
  ["/znak.svg", ["public/znak.svg", "image/svg+xml"]],
  ["/latin.woff2", [fonts + "latin-wght-normal.woff2", "font/woff2"]],
  ["/latin-ext.woff2", [fonts + "latin-ext-wght-normal.woff2", "font/woff2"]],
]);

async function readJson(request, max) {
  if (request.headers["content-type"] !== "application/json") throw new EditorError("Očekivan je JSON.", 415);
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > max) throw new EditorError("Zahtjev je prevelik.", 413);
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch { /* Invalid input */ }
  throw new EditorError("Neispravan upit.");
}

export function editorServer(options = {}) {
  const store = createStore(options);
  const root = options.root || projectRoot;
  const token = randomBytes(32).toString("hex");
  let writing = false;
  const server = createServer(async (req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'; object-src 'none'");
    const send = (payload, type = "application/json; charset=utf-8", status = 200) => {
      res.writeHead(status, {"Content-Type": type});
      res.end(Buffer.isBuffer(payload) ? payload : JSON.stringify(payload));
    };
    try {
      const host = "127.0.0.1:" + req.socket.localPort;
      const origin = "http://" + host;
      if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin)) {
        throw new EditorError("Uredništvo je dostupno samo s lokalne adrese.", 403);
      }
      const path = new URL(req.url, origin).pathname;
      if (req.method === "GET") {
        if (assets.has(path)) {
          const [asset, type] = assets.get(path);
          return send(await readFile(join(projectRoot, asset)), type);
        }
        if (path === "/api/state") return send({...(await store.current()), token});
        if (path === "/api/turniri") {
          const {readEvents} = await import("./tournaments.mjs");
          return send({...(await readEvents(root)), token});
        }
        if (/^\/image\/[a-z0-9-]+$/.test(path)) return send(await store.image(path.slice(7)), "image/webp");
      }
      if (req.method === "POST" && /^\/api\/(draft|apply|photo|turniri)$/.test(path)) {
        if (req.headers.origin !== origin || req.headers["x-editor-token"] !== token) {
          throw new EditorError("Osvježite uredništvo i pokušajte ponovno.", 403);
        }
        const action = path.slice(5);
        const data = await readJson(req, action === "photo" ? 14 * 1024 * 1024 : 512 * 1024);
        if (writing) throw new EditorError("Spremanje je još u tijeku.", 409);
        writing = true;
        try {
          if (action === "turniri") {
            const {saveEvents} = await import("./tournaments.mjs");
            return send({...(await saveEvents(root, data)), token});
          }
          const key = await store.change(action, data);
          return send({key, ...(await store.current()), token});
        } finally { writing = false; }
      }
      throw new EditorError("Stranica nije pronađena.", 404);
    } catch (error) {
      if (!(error instanceof EditorError)) console.error(error);
      const message = error instanceof EditorError ? error.message :
        "Provjera ili izgradnja nije uspjela. Provjerite poruku u terminalu i pokušajte ponovno.";
      send({error: message}, undefined, error.status || 500);
    }
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  editorServer().listen(4330, "127.0.0.1", () => {
    console.log("Lokalno uredništvo → http://127.0.0.1:4330/");
  });
}
