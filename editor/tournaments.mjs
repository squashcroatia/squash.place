import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { buildTestSite } from "./build.mjs";
import { EditorError } from "./store.mjs";
import { localTournaments, esfSnapshot } from "../src/feed-schema.js";

const localFile = "src/content/local-tournaments.json";
export async function readEvents(root) {
  const local = await readFile(join(root,localFile), "utf8");
  const remote = await readFile(join(root,"src/content/esf-tournaments.json"), "utf8");
  return {
    revision: createHash("sha256").update(local).update(remote).digest("hex"),
    local: localTournaments.parse(JSON.parse(local)),
    imported: esfSnapshot.parse(JSON.parse(remote)).tournaments,
  };
}

export async function saveEvents(root, body, build = buildTestSite) {
  const check = async () => {
    const current = await readEvents(root);
    if (body.revision !== current.revision) throw new EditorError("Raspored je promijenjen. Osvježite stranicu prije spremanja.",409);
    return current;
  };
  const {local, imported} = await check();
  const index = body.index;
  if (!Number.isInteger(index) || index < -1 || index >= local.length) throw new EditorError("Turnir nije pronađen.");
  if (body.remove === true && index >= 0) local.splice(index, 1);
  else {
    const parsed = localTournaments.safeParse([body.event]);
    if (!parsed.success) throw new EditorError("Provjerite obvezna polja, datume i format poveznice. Završetak ne može biti prije početka.");
    const event = parsed.data[0];
    const same = other => other.name.toLocaleLowerCase("hr") === event.name.toLocaleLowerCase("hr")
      && other.from <= event.to && event.from <= other.to;
    if (imported.some(same) || local.some((other,i) => i !== index && same(other))) throw new EditorError("Turnir tog naziva već postoji u odabranom rasponu.");
    if (index === -1) local.push(event);
    else local[index] = event;
  }
  local.sort((a,b) => a.from.localeCompare(b.from));
  await build({root, files:{ [localFile]: JSON.stringify(local, null, 2) + "\n" }, beforeCommit:check});
  return readEvents(root);
}
