const key = "squash.analytics.v1";
const destination = "G-8WHCL0NXLE";
const lifetime = 180 * 86400;
const denied = {ad_storage:"denied", ad_user_data:"denied", ad_personalization:"denied"};

function readChoice() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && saved.until <= Date.now()) localStorage.removeItem(key);
    if (saved?.until > Date.now() && ["yes","no"].includes(saved.choice)) return saved.choice;
  } catch { /* Bez pristupa pohrani ne pretpostavljamo privolu. */ }
}

function clearCookies() {
  for (const item of document.cookie.split(";")) {
    const name = item.split("=")[0].trim();
    if (/^_ga(?:_[\w-]+)?$/.test(name)) {
      for (const domain of ["","; Domain=squash.place"])
        document.cookie = name + "=; Max-Age=0; Path=/; Secure; SameSite=Lax" + domain;
    }
  }
}

function trackContent(send) {
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.closest("dialog, #cookie-choice")) return;
    const path = link.pathname;
    const internal = link.origin === location.origin;
    const slide = link.closest(".featured article");
    const court = link.closest(".court-card");
    if (slide && internal) {
      const position = [...slide.parentElement.children].indexOf(slide) + 1;
      send("carousel_click",{slide_position:position, article_path:path});
    } else if (court) {
      send(link.matches(".court-links .button") ? "booking_click" : "court_click",{court_id:court.id});
    } else if (internal && path.startsWith("/klubovi/")) {
      send("club_click",{club_path:path});
    } else if (link.matches(".schedule .event, .schedule li[data-from] h3 a") ||
               (internal && path.startsWith("/natjecanja/"))) {
      send("tournament_click",{tournament_name:(link.querySelector("h3") ?? link).textContent.trim().replace(/\s*↗$/, "").slice(0,100)});
    } else if (internal && (path.startsWith("/squash/") || path === "/hrvatska/squash-tereni/")) {
      send("court_click",{court_path:path});
    } else if (link.hostname === "liga.squash.place" || (internal && path === "/lige/")) {
      send("league_click",{});
    }
  }, true);

  const body = document.querySelector(".story-body, article.guide > section");
  if (!body) return;
  let timer, remaining = 10000, start;
  function activeTime() {
    if (document.hidden) {
      clearTimeout(timer);
      if (start !== undefined) remaining -= performance.now() - start;
      start = undefined;
    } else {
      start = performance.now();
      timer = setTimeout(() => {
        document.removeEventListener("visibilitychange", activeTime);
        send("article_read",{article_path:location.pathname});
      }, remaining);
    }
  }
  document.addEventListener("visibilitychange", activeTime);
  activeTime();
  const end = body.lastElementChild;
  if (end && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(item => item.isIntersecting)) {
        observer.disconnect();
        send("article_complete",{article_path:location.pathname});
      }
    });
    observer.observe(end);
  }
}

export function initAnalytics() {
  const panel = document.getElementById("cookie-choice");
  const settings = document.getElementById("cookie-settings");
  if (location.origin !== "https://squash.place" || !panel || !settings) return;
  const eligible = panel.dataset.measure === "yes" &&
    !/^\/(kontakt|pretraga|lige|admin)(\/|$)/i.test(location.pathname) &&
    ![...new URLSearchParams(location.search).keys()].some(k => /^(q|s|search|query|keyword|igrac)$/i.test(k));
  let choice = readChoice();
  let started = false;
  const disableKey = "ga-disable-" + destination;
  function gtag() { window.dataLayer.push(arguments); }
  function load() {
    if (!eligible || choice !== "yes" || started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    gtag("consent","default",{...denied,analytics_storage:"denied"});
    gtag("consent","update",{...denied,analytics_storage:"granted"});
    let referrer = "";
    try { referrer = new URL(document.referrer).origin + "/"; } catch {}
    gtag("set",{
      allow_google_signals:false, allow_ad_personalization_signals:false,
      allow_enhanced_conversions:false, cookie_expires:lifetime, cookie_update:false,
      page_location:location.origin + location.pathname, page_referrer:referrer
    });
    gtag("js",new Date());
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-TH8VZX2N";
    script.referrerPolicy = "origin";
    document.head.append(script);
    trackContent((name, params) => {
      if (choice === "yes") gtag("event",name,{...params,send_to:destination});
    });
  }
  function show(open) {
    panel.hidden = !open;
    settings.setAttribute("aria-expanded",String(open));
    panel.querySelector("#cookie-state").textContent = choice === "yes" ? "Privola je dana." :
      choice === "no" ? "Analitika je odbijena." : "";
    if (!open) panel.querySelector("details").open = false;
  }
  function change(next) {
    choice = next;
    show(!next && eligible);
    if (next === "yes") return load();
    if (started) {
      window[disableKey] = true;
      gtag("consent","update",{...denied,analytics_storage:"denied"});
    }
    clearCookies();
    if (started) location.reload();
  }
  settings.hidden = false;
  settings.onclick = () => {
    show(true);
    panel.querySelector("h2").focus({preventScroll:true});
  };
  function dismiss() {
    const restore = panel.contains(document.activeElement);
    show(false);
    if (restore) settings.focus({preventScroll:true});
  }
  panel.querySelector("#cookie-close").onclick = dismiss;
  panel.addEventListener("keydown",event => { if (event.key === "Escape") dismiss(); });
  for (const button of panel.querySelectorAll("[data-choice]")) {
    button.onclick = () => {
      const next = button.dataset.choice;
      try { localStorage.setItem(key, JSON.stringify({choice:next,until:Date.now()+lifetime*1000})); }
      catch { /* Odluka vrijedi samo za ovu stranicu. */ }
      dismiss();
      change(next);
    };
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) change(readChoice());
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted && choice !== readChoice()) change(readChoice());
  });
  show(!choice && eligible);
  if (choice === "yes") load();
  else clearCookies();
}
