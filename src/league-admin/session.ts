// Browser-side protection for an unattended administration tab.
// Server authorization still belongs to Supabase and the database policies.
const idle = 30 * 60_000;
const maximum = 8 * 60 * 60_000;
const clockKey = "zavrtnica-admin-clock-v1";

export function beginSession() {
  const now = Date.now();
  sessionStorage.setItem(clockKey, JSON.stringify([now, now]));
}

export function forgetSession() {
  sessionStorage.removeItem(clockKey);
}

export function remaining(now = Date.now()) {
  try {
    const [start,last] = JSON.parse(sessionStorage.getItem(clockKey) || "[]");
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(last) ||
        start < 0 || start > last || last > now) return 0;
    return Math.max(0, Math.min(start + maximum, last + idle) - now);
  } catch {
    return 0;
  }
}

export function watchSession(expire: () => void) {
  let timer: number | undefined;
  let stopped = false;
  function check(event?: Event) {
    if (stopped) return;
    window.clearTimeout(timer);
    const now = Date.now();
    if (!remaining(now)) {
      stop();
      expire();
      return;
    }
    if (event?.isTrusted && activity.includes(event.type)) {
      const [start] = JSON.parse(sessionStorage.getItem(clockKey)!);
      sessionStorage.setItem(clockKey, JSON.stringify([start, now]));
    }
    timer = window.setTimeout(check, remaining(now));
  }
  const activity = ["keydown","pointerdown","wheel","touchstart","input"];
  const events = [...activity,"focus","pageshow","visibilitychange"];
  function stop() {
    stopped = true;
    window.clearTimeout(timer);
    for (const name of events) window.removeEventListener(name, check, true);
  }
  for (const name of events) window.addEventListener(name, check, {capture:true, passive:true});
  check();
  return stop;
}
