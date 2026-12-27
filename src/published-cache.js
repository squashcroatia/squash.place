// Per Worker isolate. Store only completed public data, never cross-request promises.
export function createPublishedCache(now=Date.now) {
  const values = new Map();
  let size = 0;
  const budget = 2_000_000;
  function remove(key) {
    const old = values.get(key);
    if (old) size -= old.json.length;
    values.delete(key);
  }
  return async function read(key, load) {
    const entry = values.get(key);
    if (entry && now() < entry.fresh) return JSON.parse(entry.json);
    let result;
    try {
      result = await load();
    } catch (error) {
      if (!entry || now() >= entry.until ||
          !(error.name === "TimeoutError" || error instanceof TypeError ||
            /^Sanity HTTP (429|5\d\d)$/.test(error.message))) throw error;
      console.warn("Sanity: privremeno prikazujem prethodno objavljeno izdanje");
      return JSON.parse(entry.json);
    }
    const json = JSON.stringify(result);
    remove(key);
    if (json.length <= budget) {
      while (values.size >= 24 || size + json.length > budget) remove(values.keys().next().value);
      values.set(key, {json, fresh: now()+60_000, until: now()+300_000});
      size += json.length;
    }
    return result;
  };
}
