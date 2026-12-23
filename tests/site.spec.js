import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readdirSync } from "node:fs";

const pages = readdirSync("dist", { recursive: true })
  .filter(name => name.endsWith(".html"))
  .map(name => "/" + name.replaceAll("\\", "/").replace(/index\.html$/, ""));
const story = pages.find(name => name.startsWith("/vijesti/") && name !== "/vijesti/");
const representative = ["/", story, "/vijesti/", "/hrvatska/squash-tereni/", "/kalendar/", "/lige/", "/za-pocetnike/", "/ranking/zenski-psa/"];

test.beforeEach(async ({ page }) => {
  // Izoliraj vanjski servis i provjeri prikaz bez portreta igrača.
  await page.route("https://**", route => route.abort());
});

test("Svaka stranica ima jedan naslov, valjana sidra i interne poveznice", async ({ page, request }) => {
  test.setTimeout(180000);
  const search = await (await request.get("/pretraga.json")).json();
  const links = new Set(search.map(result => result.href));
  const ids = new Map();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400 && !response.url().endsWith("/404.html")) errors.push(response.url());
  });
  for (const path of pages) {
    await page.goto(path);
    await expect(page.locator("meta[name=robots]")).toHaveAttribute("content","noindex, nofollow");
    await expect(page.locator("h1"), path).toHaveCount(1);
    const data = await page.evaluate(() => ({
      ids: Array.from(document.querySelectorAll("[id]"), el => el.id),
      links: Array.from(document.links).filter(a => a.origin === location.origin).map(a => a.pathname + a.hash),
    }));
    expect(new Set(data.ids).size, path).toBe(data.ids.length);
    ids.set(path, data.ids);
    data.links.forEach(link => links.add(link));
  }
  for (const link of links) {
    const [path, hash] = link.split("#");
    expect(pages, link).toContain(path);
    if (hash) expect(ids.get(path), link).toContain(hash);
  }
  expect(errors).toEqual([]);
});

test("Kalendar prikazuje četiri skupine, a lige imaju izravne poveznice", async ({page}) => {
  await page.goto("/kalendar/");
  await expect(page.getByText("Okvirni termin")).toHaveCount(0);
  await expect(page.locator("input[type=date]")).toHaveCount(0);
  for (const id of ["turniri", "juniori", "masters", "svijet"]) {
    const section = page.locator(`section[aria-labelledby="${id}"]`);
    await expect(section.locator("h2")).toBeVisible();
    const extra = section.locator("details");
    if (await extra.count()) {
      await extra.locator("summary").click();
      await expect(extra.locator("li").last()).toBeVisible();
    }
  }
  await page.locator("#rubrike").getByText("Lige",{exact:true}).click();
  await page.locator("#rubrike").getByText("Sve lige",{exact:true}).click();
  await expect(page.locator(".leagues a")).toHaveCount(4);
  await expect(page.locator(".leagues h2")).toHaveText([/Zavrtnica/, /Međimurje – muškarci/, /Međimurje – žene/, /SQUASHer/]);
  await expect(page.getByRole("link",{name:/Poredak i informacije za SQUASHer/})).toHaveAttribute("href","https://www.squasher.hr/dashboard/league");
});

test("Naslovnica svakih pet sekundi izmjenjuje tri najnovije vijesti", async ({page}) => {
  await page.clock.install();
  await page.goto("/");
  const cards = page.locator(".featured article");
  await expect(cards).toHaveCount(3);
  const dates = await cards.locator("time").evaluateAll(nodes => nodes.map(n => n.dateTime));
  expect(dates).toEqual([...dates].sort().reverse());
  const links = await cards.locator("a").evaluateAll(nodes => nodes.map(n => n.href));
  expect(new Set(links).size).toBe(3);
  const latest = await page.locator(".latest a").evaluateAll(nodes => nodes.map(n => n.href));
  expect(links.filter(href => latest.includes(href))).toEqual([]);
  await expect(page.locator(".featured .controls")).toBeVisible();
  await page.clock.fastForward(4000);
  await expect(cards.first()).toBeVisible();
  await page.clock.fastForward(1000);
  await expect(cards.nth(1)).toBeVisible();
  await page.clock.fastForward(5000);
  await expect(cards.nth(2)).toBeVisible();
  await page.clock.fastForward(5000);
  await expect(cards.first()).toBeVisible();
});

test("Svi plasmani imaju jednak prikaz, uključujući prva tri mjesta", async ({page}) => {
  await page.goto("/vijesti/croatian-junior-open-2025-medalje/");
  const cells = page.locator(".story tbody td:last-child");
  expect(await cells.allTextContents()).toEqual(expect.arrayContaining(["1.","2.","3."]));
  const styles = await cells.evaluateAll(items => items.map(cell => {
    const style = getComputedStyle(cell);
    return [cell.childElementCount, style.backgroundColor, style.color, style.fontWeight];
  }));
  expect(styles[0][0]).toBe(0);
  expect(styles[0][1]).toBe("rgba(0, 0, 0, 0)");
  for (const style of styles) expect(style).toEqual(styles[0]);
});

test("Rezultati, oznake i galerije juniora", async ({page}) => {
  await page.goto("/vijesti/slovak-junior-open-2026/");
  await expect(page.locator(".story tbody tr").first()).toContainText("GU11");
  await expect(page.locator(".story tbody tr").filter({hasText:"Lovro Kos"}).locator("td").last()).toHaveText("2.");
  await page.goto("/vijesti/hungarian-junior-open-2026/");
  await expect(page.locator("h1")).toHaveText("Uspješan nastup naših juniora u Budimpešti");
  await expect(page.locator(".story")).not.toContainText("Fabijan Đuran");
  await expect(page.locator(".sources a")).toHaveCount(1);
  await page.goto("/vijesti/balkan-squash-championships-2026/");
  await expect(page.getByText("Galerija fotografija",{exact:false})).toHaveAttribute("href",/drive.google.com\/drive\/folders/);
  await page.locator(".topics a").filter({hasText:"Vid Jurković"}).click();
  await expect(page.locator("#query")).toHaveValue("Vid Jurković");
  await expect(page.locator('#all-links a[href="/vijesti/balkan-squash-championships-2026/"]')).toBeVisible();
  await expect(page.locator('#all-links a[href="/vijesti/slovenian-masters-2026-hrvatska-cetvrtfinala/"]')).toBeHidden();
});

test("Rubrike vode izravno do vijesti i početničkog vodiča", async ({page}) => {
  for (const path of ["/hrvatska/", "/svijet/", "/juniori/"]) {
    await page.goto(path);
    await expect(page.locator("header nav a[href='/profili/'], footer a[href='/profili/'], nav[aria-label='Filtriraj vijesti']")).toHaveCount(0);
    await expect(page.locator("#popis article").first()).toBeVisible();
  }
  await page.locator("#rubrike a[href='/za-pocetnike/']").click();
  await expect(page.locator("main article")).toHaveCount(1);
  await expect(page.locator("main")).toContainText("tri dobivena seta");
  await expect(page.locator("a[href='https://worldsquashofficiating.com/rules-of-squash/']")).toBeVisible();
});

test("Mediji su u glavnom izborniku na računalu i mobitelu", async ({page}) => {
  const link = page.locator('#rubrike a[href="/media/"]');
  for (const width of [1280, 1121, 360]) {
    await page.setViewportSize({width,height:900});
    await page.goto("/");
    if (width === 360) await page.getByRole("button",{name:"Izbornik"}).click();
    await expect(link).toBeVisible();
    await expect(link).toHaveText("Mediji");
    await expect(link).toBeInViewport({ratio:1});
    if (width > 1120) {
      await page.evaluate(() => document.fonts.ready);
      for (const selector of ['#rubrike a[href="/za-pocetnike/"]', '.masthead .button span']) {
        expect(await page.locator(selector).evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getClientRects().length;
        })).toBe(1);
      }
    }
    await link.click();
    await expect(link).toHaveAttribute("aria-current","page");
    await expect(page.locator("main section h2")).toHaveText(["Profesionalni squash","Vijesti i intervjui"]);
    const pro = page.locator("main section").filter({hasText:"Profesionalni squash"});
    await expect(pro.getByRole("link",{name:/SquashSkills/})).toHaveAttribute("href","https://squashskills.com/");
    await expect(page.locator("main")).not.toContainText(/besplat|pretplat|BetterSquash|Scottish Squash/i);
    await expect(page.locator("main section small")).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("Vodič prikazuje cijeli teren na mobitelu i računalu", async ({page}) => {
  await page.goto("/za-pocetnike/");
  const photo = page.locator(".guide > figure img").first();
  await expect(photo).toHaveAttribute("alt", /staklenim stražnjim zidom/);
  for (const width of [390, 1280]) {
    await page.setViewportSize({width, height: 900});
    const difference = await photo.evaluate(async img => {
      await img.decode();
      return Math.abs(img.clientHeight - img.clientWidth * img.naturalHeight / img.naturalWidth);
    });
    expect(difference).toBeLessThan(2);
  }
});

test("Servis s obiju strana prikazuje suprotnu četvrtinu i pogodak na zidu", async ({page}) => {
  await page.goto("/za-pocetnike/");
  const diagram=page.locator("h2 + #servis");
  await expect(diagram).toBeVisible();
  await expect(page.locator("#servis + p")).toContainText("Plavom bojom");
  for (const width of [320, 640, 1280]) {
    await page.setViewportSize({width,height:900});
    for (const left of [true,false]) {
      await diagram.locator(left?'label[for="servis-left"]':'label[for="servis-right"]').click();
      await expect(diagram.locator("dl:visible dd").last()).toHaveText(left?"Desna stražnja četvrtina":"Lijeva stražnja četvrtina");
      const positions=await diagram.evaluate(el => Array.from(el.querySelectorAll("svg circle"), dot => {
        const d=dot.getBoundingClientRect(), svg=dot.ownerSVGElement.getBoundingClientRect();
        return (d.left+d.width/2-svg.left)/svg.width;
      }));
      expect(positions[0]<.5).toBe(left);
      expect(positions[2]>.5).toBe(left);
      expect(positions[1]).toBeCloseTo(positions[4],2);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
    }
  }
});

test("Karta se povezuje s odabirom grada i karticom terena", async ({page}) => {
  await page.goto("/hrvatska/squash-tereni/");
  await expect(page.locator(".court-card")).toHaveCount(19);
  await expect(page.locator(".court-grid")).not.toContainText(/€|cjenik|radno vrijeme/i);
  await page.locator("#court-city").selectOption("Kotoriba");
  await expect(page.locator(".city-dot")).toHaveText("1");
  await expect(page.locator(".court-card:visible")).toContainText("Nikole Zrinskog 20");
  await page.locator("#court-city").selectOption("Zagreb");
  await expect(page.locator(".city-dot")).toHaveText("5");
  await page.locator(".city-dot").click();
  await page.locator(".city-links a").first().click();
  await expect(page.locator(".court-card:target")).toBeVisible();
});

test("Vrtuljak, PSA i poveznice rubrika vode na odabrani sadržaj", async ({page}) => {
  await page.goto("/");
  const active = page.locator(".featured article:visible a");
  const lead = await active.getAttribute("href");
  await page.getByRole("button", {name: "Sljedeća vijest"}).click();
  await expect(active).not.toHaveAttribute("href",lead);
  await page.getByRole("button", {name: "Prethodna vijest"}).click();
  await expect(active).toHaveAttribute("href",lead);
  await page.getByRole("button", {name: "Žene"}).click();
  await page.getByRole("link", {name: "Cijela ljestvica"}).click();
  await expect(page).toHaveURL(/\/ranking\/zenski-psa\/$/);
  await expect(page.locator("tbody tr")).toHaveCount(20);
  await page.locator("#rubrike").getByText("Hrvatska").click();
  await expect(page).toHaveURL(/\/hrvatska\/$/);
  await page.locator(".results .item a").first().click();
  await expect(page.locator(".related")).toBeVisible();
});

test("Pretraga je dostupna tipkovnicom i pronalazi slova s dijakriticima", async ({page}) => {
  await page.goto("/");
  const search = page.getByRole("button", {name: "Pretraži web"});
  await search.press("Enter");
  const query = page.getByRole("searchbox", {name: "Pojam za pretragu"});
  await expect(query).toBeFocused();
  await query.fill("zzzxxyyx");
  await expect(page.getByRole("status")).toContainText("Nema rezultata");
  await query.fill("franka vidovic");
  await expect(page.locator("dialog a").first()).toContainText("Vidović");
  await query.fill("cakovec");
  await expect(page.locator("dialog a").first()).toContainText("Squash Arena Čakovec");
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  await search.press("Enter");
  await page.locator("dialog a").first().click();
  await expect(page.locator(".court-card:target")).toContainText("Squash Arena Čakovec");
  await search.click();
  await query.fill("paul coll");
  await expect(page.locator("dialog a").first()).toContainText("Paul Coll");
  await page.locator("dialog a").first().click();
  await expect(page.locator("tr:target")).toContainText("Paul Coll");
});

test("Mobilna navigacija, filtri terena i poništavanje pretrage", async ({page}) => {
  await page.setViewportSize({width: 360, height: 760});
  await page.goto("/");
  const toggle = page.getByRole("button", {name: "Izbornik"});
  await toggle.click();
  await page.locator("#rubrike summary").filter({hasText:"Ljestvice"}).click();
  await expect(page.getByRole("link", {name: "Muška PSA ljestvica"})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#rubrike summary").filter({hasText:"Ljestvice"})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await page.getByRole("link", {name: "Pronađi teren"}).click();
  const input = page.locator("#court-search");
  const cards = page.locator("[data-court]:visible");
  const count = await cards.count();
  await input.fill("djakovo");
  await expect(cards.first()).toContainText("Đakovo");
  await page.locator("#court-city").selectOption("Zagreb");
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", {name: "Poništi pretragu"}).click();
  await expect(input).toBeFocused();
  await expect(cards).toHaveCount(count);
});

test("Glavni sadržaj i navigacija dostupni su i bez JavaScripta", async ({browser, baseURL}) => {
  const page = await browser.newPage({baseURL, javaScriptEnabled: false, viewport: {width: 375,height: 800}});
  await page.goto("/");
  await expect(page.locator(".featured h2").first()).toBeVisible();
  await expect(page.locator("#rubrike")).toBeVisible();
  await page.locator("#rubrike a[href='/kalendar/']").click();
  await expect(page.locator("h1")).toHaveText("Kalendar squash natjecanja");
  await page.close();
});

test("Prijelomi od 320 do 1440 px bez vodoravnog prelijevanja", async ({page}) => {
  for (const path of representative) {
    await page.goto(path);
    for (const width of [320, 360, 390, 600, 768, 900, 993, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect.soft(overflow, path + " " + width).toBeLessThanOrEqual(0);
      if (path.includes("/ranking/")) {
        expect.soft(await page.locator(".ranking-scroll").evaluate(el => el.scrollWidth - el.clientWidth), String(width)).toBe(0);
      }
    }
  }
});

test("Automatska provjera pristupačnosti svih tipova stranica", async ({page}) => {
  for (const path of representative) {
    await page.goto(path);
    const {violations} = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    expect.soft(violations.map(v => [v.id,v.nodes.map(n => [n.target, n.failureSummary])]),path).toEqual([]);
  }
});
