import { execFile } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));

async function exists(path) {
  try { await stat(path); return true; }
  catch (error) { if (error.code !== "ENOENT") throw error; return false; }
}

async function verifyTestOutput(directory) {
  const robots = await readFile(join(directory, "robots.txt"), "utf8");
  if (!/^User-agent:\s*\*\s*\r?\nDisallow:\s*\/\s*$/im.test(robots)) {
    throw new Error("Nedostaje zabrana indeksiranja u robots.txt.");
  }
  const pages = (await readdir(directory, { recursive: true })).filter(file => file.endsWith(".html"));
  if (!pages.includes("index.html")) throw new Error("Nedostaje naslovnica.");
  for (const file of pages) {
    const html = await readFile(join(directory, file), "utf8");
    const robotsTag = html.match(/<meta\b[^>]*\bname=["']robots["'][^>]*>/i)?.[0];
    if (!robotsTag || !/\bnoindex\b/i.test(robotsTag) || !/\bnofollow\b/i.test(robotsTag)) {
      throw new Error(`Nedostaje zaštita testnog izdanja u datoteci ${file}.`);
    }
  }
  return pages.length;
}

// No dependency installation, network sync, npm hooks or deployment in the editorial build.
async function compile(stage) {
  await promisify(execFile)(process.execPath, [join(projectRoot, "node_modules/astro/bin/astro.mjs"), "build"], {
    cwd: stage, windowsHide: true, timeout: 180_000, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", SITE_MODE: "test" },
  });
}

// Only change the live files after the replacement has been fully built and verified.
export async function buildTestSite({
  root = projectRoot, files = {}, beforeCommit = async () => {}, build = compile,
} = {}) {
  const paths = Object.keys(files);
  for (const path of paths) {
    if (!/^(src\/content\/[\w-]+\.json|public\/photos\/[\w-]+\.webp|\.editor-data\/state\.json)$/.test(path)) {
      throw new Error(`Nedopuštena datoteka za izgradnju: ${path}`);
    }
  }
  const work = resolve(root, ".editor-data");
  await mkdir(work, { recursive: true });
  const lockPath = join(work, "build.lock");
  const lock = await open(lockPath, "wx").catch(error => {
    if (error.code === "EEXIST") throw new Error("Druga izgradnja još je u tijeku. Pokušajte ponovno.");
    throw error;
  });
  let temporary;
  let preserve = false;
  try {
    await lock.writeFile(String(process.pid));
    temporary = await mkdtemp(join(work, "build-"));
    const stage = join(temporary, "site");
    const previous = join(temporary, "previous");
    await mkdir(stage);
    await mkdir(previous);
    for (const item of ["src", "public", "scripts", "package.json", "astro.config.mjs", "tsconfig.json"]) {
      const source = join(root, item);
      if (await exists(source)) await cp(source, join(stage, item), { recursive: true });
    }
    for (const path of paths) {
      const target = join(stage, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, files[path]);
    }
    await build(stage, root);
    const pages = await verifyTestOutput(join(stage, "dist"));
    await beforeCommit();
    const undo = [];
    try {
      for (const path of [...paths, "dist"]) {
        const target = join(root, path);
        const backup = join(previous, path);
        const staged = join(stage, path);
        await mkdir(dirname(target), { recursive: true });
        if (await exists(target)) {
          await mkdir(dirname(backup), { recursive: true });
          if (path === "dist") await rename(target, backup);
          else await copyFile(target, backup);
          undo.unshift(() => rename(backup, target));
        } else {
          undo.unshift(() => rm(target, { force: true }));
        }
        await rename(staged, target);
      }
    } catch (error) {
      for (const restore of undo) {
        try { await restore(); }
        catch { preserve = true; }
      }
      if (preserve) throw new Error(`Provjerite sigurnosnu kopiju u mapi ${previous}.`, { cause: error });
      throw error;
    }
    return { pages };
  } finally {
    await lock.close();
    await rm(lockPath, { force: true });
    if (temporary && !preserve && relative(work, temporary).startsWith("build-") && dirname(temporary) === work) {
      // Only a directory created by this invocation can be removed here.
      await rm(temporary, { recursive: true, force: true, maxRetries: 3 }).catch(() => {
        console.warn("Privremena mapa ostala je zaključana.", temporary);
      });
    }
  }
}
