const byId = id => document.getElementById(id);
const element = (tag, text) => {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  return item;
};
const categories = { hrvatska: "Hrvatska", svijet: "Svijet" };
const normalize = text => text.toLocaleLowerCase("hr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "dj");
const toSlug = title => normalize(title).replace(/[^a-z0-9]+/g, "-").slice(0, 140).replace(/^-|-$/g, "");
const day = value => value ? new Date(value).toLocaleDateString("hr-HR", {timeZone:"UTC"}) : "";
const localDate = () => new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Zagreb"}).format(new Date());
let data;
let key;
let dirty = false;
let busy = false;
let autoSlug = true;

function notice(text, error = false) {
  byId("message").textContent = text;
  byId("message").classList.toggle("error", error);
}
function modified() {
  dirty = true;
  notice("Nespremljene promjene");
}
function canSwitch() {
  return !busy && (!dirty || confirm("Odbaciti nespremljene promjene?"));
}
function link(name, url) {
  const item = element("a", name);
  if (/^https?:\/\//i.test(url)) {
    item.href = url;
    item.rel = "noopener noreferrer";
    item.target = "_blank";
  }
  return item;
}

async function request(action = "state", payload) {
  const options = payload ? {
    method: "POST",
    headers: {"Content-Type": "application/json", "X-Editor-Token": data.token},
    body: JSON.stringify({...payload, revision:data.revision}),
  } : {};
  const response = await fetch("/api/" + action, options);
  const next = await response.json();
  if (!response.ok) throw new Error(next.error);
  data = next;
  return next.key;
}

function renderList() {
  const items = new Map(data.articles.map(a => [a.slug,a]));
  for (const [id, article] of Object.entries(data.drafts)) items.set(id, article);
  const list = byId("list");
  list.replaceChildren();
  const filter = normalize(byId("filter").value.trim());
  const category = byId("category").value;
  const entries = Array.from(items).sort(([a,x],[b,y]) =>
    Number(!!data.drafts[b]) - Number(!!data.drafts[a]) || y.date.localeCompare(x.date));
  for (const [id, article] of entries) {
    const draft = !!data.drafts[id];
    if (category && (category === "draft" ? !draft : category !== article.section)) continue;
    if (!normalize(article.title + " " + article.slug).includes(filter)) continue;
    const button = element("button");
    button.type = "button";
    if (id === key) button.setAttribute("aria-current","true");
    const status = draft ? "Skica" : article.featured ? "Naslovnica" : "";
    const meta = [status, categories[article.section], day(article.date)].filter(Boolean);
    button.append(element("small", meta.join(" · ")), article.title || "Bez naslova");
    button.addEventListener("click", () => { if (canSwitch()) openArticle(id); });
    list.append(button);
  }
  if (!list.childElementCount) list.append(element("p","Nema rezultata za ovaj filtar."));
}

function addSource({name = "", url = ""} = {}) {
  const row = element("div");
  row.className = "source";
  for (const [label, value, type] of [["Naziv izvora",name,"text"],["Poveznica",url,"url"]]) {
    const field = element("label",label);
    const input = element("input");
    input.type = type;
    input.value = value;
    input.required = true;
    input.maxLength = type === "url" ? 2000 : 500;
    if (type === "url") input.placeholder = "https://…";
    field.append(input);
    row.append(field);
  }
  const remove = element("button","×");
  remove.type = "button";
  remove.setAttribute("aria-label","Ukloni izvor");
  remove.addEventListener("click", () => {
    row.remove();
    modified();
    byId("add-source").focus();
  });
  row.children[0].after(remove);
  byId("sources").append(row);
}

function showImage(id, target, credit) {
  const photo = data.photos[id];
  const image = byId(target);
  const caption = byId(credit);
  image.hidden = !photo || photo.previewOnly === true;
  caption.replaceChildren();
  if (!photo) return;
  if (photo.previewOnly) {
    caption.append(photo.caption + " " + photo.author + ". Prava za javnu objavu još nisu potvrđena. ", link("Izvor ↗",photo.source));
    return;
  }
  image.src = "/image/" + id;
  image.alt = photo.alt;
  image.style.objectPosition = (photo.focusX ?? 50) + "% " + (photo.focusY ?? 50) + "%";
  caption.textContent = photo.illustration
    ? "AI ilustracija · " + photo.alt
    : [photo.caption, photo.author, photo.license].filter(Boolean).join(" · ");
}

function photos(selected) {
  const choice = byId("photoId");
  choice.replaceChildren(new Option("Odaberi sliku",""));
  for (const [id,photo] of Object.entries(data.photos)) {
    const type = photo.illustration ? "Ilustracija" : photo.previewOnly ? "Test" : "Foto";
    choice.append(new Option(type + " · " + photo.alt,id));
  }
  choice.value = selected;
  showImage(selected, "photo", "credit");
}
function renderHistory() {
  const history = byId("history");
  history.replaceChildren();
  const versions = data.versions.filter(version => version.key === key);
  if (!versions.length) {
    history.append(element("p","Nakon spremanja možete vratiti raniju verziju u obrazac."));
    return;
  }
  for (const version of versions) {
    const dateTime = new Date(version.at).toLocaleString("hr-HR", {dateStyle:"short", timeStyle:"medium"});
    const button = element("button", version.article.title || "Bez naslova");
    button.type = "button";
    button.append(element("small", version.label + " · " + dateTime), element("small","Vrati u obrazac ↗"));
    button.addEventListener("click", () => {
      if (!canSwitch()) return;
      openArticle(key, version.article);
      modified();
      notice("Ranija verzija je u obrascu. Spremite je kao skicu ili primijenite na test.");
    });
    history.append(button);
  }
}
function openArticle(id, version, focus = true) {
  key = id;
  const current = data.articles.find(a => a.slug === id);
  const selected = version ?? data.drafts[id] ?? current ?? {
    section:"hrvatska", title:"", slug:"", date:localDate(), paragraphs:[], summary:"", photoId:"", sources:[{}],
  };
  dirty = false;
  byId("heading").textContent = current ? "Uredi članak" : "Novi članak";
  notice(data.drafts[id] ? "Spremljena skica" : current ? "Testno izdanje" : "Novi unos");
  byId("slug").readOnly = !!current;
  autoSlug = !current && !selected.slug;
  byId("slug-hint").textContent = current ? "Adresa postojećeg članka ostaje ista." : "Predložena adresa prati naslov dok je sami ne uredite.";
  for (const field of ["title","section","date","summary","slug","gallery"]) byId(field).value = selected[field] || "";
  byId("featured").checked = !!selected.featured;
  byId("body").value = selected.paragraphs.join("\n\n");
  byId("tags").value = (selected.tags ?? current?.tags ?? []).join("\n");
  byId("sources").replaceChildren();
  selected.sources.forEach(addSource);
  photos(selected.photoId);
  renderHistory();
  renderList();
  if (focus) {
    byId("heading").focus({preventScroll:true});
    document.querySelector(".tools").scrollIntoView({block:"start"});
  }
}
function article() {
  const fields = ["title","slug","section","date","summary","photoId","gallery"];
  const values = Object.fromEntries(fields.map(id => [id,byId(id).value.trim()]));
  values.featured = byId("featured").checked;
  values.tags = byId("tags").value.split("\n").map(tag => tag.trim()).filter(Boolean);
  values.paragraphs = byId("body").value.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  values.sources = Array.from(document.querySelectorAll(".source"), row => ({
    name: row.querySelector("input[type=text]").value.trim(),
    url: row.querySelector("input[type=url]").value.trim(),
  }));
  return values;
}
function preview() {
  const item = article();
  byId("sample-meta").textContent = categories[item.section] + " · " + day(item.date);
  byId("sample-title").textContent = item.title || "Bez naslova";
  byId("sample-summary").textContent = item.summary;
  byId("sample-text").replaceChildren(...item.paragraphs.map(p => element("p",p)));
  showImage(item.photoId, "sample-photo", "sample-credit");
  const sources = [...item.sources];
  if (item.gallery) sources.push({name:"Galerija",url:item.gallery});
  byId("sample-links").replaceChildren(...sources.map(source => {
    const row = element("li");
    row.append(link(source.name || "Izvor",source.url));
    return row;
  }));
  byId("reading").showModal();
}
async function save(action) {
  if (busy) return;
  const draft = action === "draft";
  busy = true;
  document.querySelector(".workspace").inert = true;
  notice(draft ? "Spremam skicu…" : "Provjeravam članak i obnavljam testno izdanje…");
  try {
    const id = await request(action, {key, article:article()});
    openArticle(id, undefined, false);
    notice(draft ? "Skica je spremljena." : "Testno izdanje je obnovljeno. ");
    if (!draft) byId("message").append(link("Otvori članak ↗","http://127.0.0.1:4321/vijesti/" + id + "/"));
  } catch (error) {
    notice(error.message,true);
  } finally {
    busy = false;
    document.querySelector(".workspace").inert = false;
    byId("message").scrollIntoView({block:"nearest"});
  }
}

function fileData(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.addEventListener("load",()=>resolve(reader.result.split(",")[1]));
    reader.addEventListener("error",()=>reject(new Error("Datoteku nije moguće otvoriti.")));
    reader.readAsDataURL(file);
  });
}
function focusPhoto() {
  const fields = byId("photo-form").elements;
  byId("crop").style.objectPosition = fields.focusX.value + "% " + fields.focusY.value + "%";
}
function resetCrop() {
  URL.revokeObjectURL(byId("crop").src);
  byId("crop").removeAttribute("src");
  byId("crop").hidden = true;
}
byId("file").addEventListener("change", () => {
  resetCrop();
  const file = byId("file").files[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    byId("file").value = "";
    byId("upload-notice").textContent = "Najveća dopuštena veličina iznosi 10 MB.";
    return;
  }
  byId("upload-notice").textContent = "";
  byId("crop").src = URL.createObjectURL(file);
  byId("crop").hidden = false;
  focusPhoto();
});
byId("upload").addEventListener("close",resetCrop);
byId("photo-form").addEventListener("input",focusPhoto);
byId("photo-form").addEventListener("submit", async e => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  const form = byId("photo-form");
  const status = byId("upload-notice");
  status.textContent = "Pripremam fotografiju…";
  form.inert = true;
  try {
    const photo = Object.fromEntries(new FormData(form));
    photo.focusX = Number(photo.focusX);
    photo.focusY = Number(photo.focusY);
    photo.permissionConfirmed = photo.permissionConfirmed === "on";
    for (const field of ["source","licenseUrl"]) if (!photo[field]) delete photo[field];
    photo.image = await fileData(byId("file").files[0]);
    const id = await request("photo",{photo});
    photos(id);
    modified();
    byId("upload").close();
  } catch (error) {
    status.textContent = error.message;
  } finally { busy = false; form.inert = false; }
});
byId("add-photo").addEventListener("click", () => {
  byId("photo-form").reset();
  byId("upload-notice").textContent = "";
  byId("upload").showModal();
});
document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
byId("photoId").addEventListener("change", e => showImage(e.target.value,"photo","credit"));
byId("add-source").addEventListener("click", () => {
  addSource();
  modified();
  byId("sources").lastElementChild.querySelector("input").focus();
});
byId("slug").addEventListener("input", () => { autoSlug = false; });
byId("title").addEventListener("input", e => { if (autoSlug) byId("slug").value = toSlug(e.target.value); });
byId("new").addEventListener("click", () => { if (canSwitch()) openArticle(""); });
byId("filter").addEventListener("input",renderList);
byId("category").addEventListener("change",renderList);
byId("preview").addEventListener("click",preview);
byId("editor").addEventListener("input",modified);
byId("editor").addEventListener("submit", e => { e.preventDefault(); save("apply"); });
byId("draft").addEventListener("click", () => save("draft"));
window.addEventListener("beforeunload", e => {
  if (dirty || busy) { e.preventDefault(); e.returnValue = true; }
});
document.querySelector(".workspace").inert = true;
try {
  await request();
  const first = Object.keys(data.drafts)[0] || data.articles.find(item => item.featured)?.slug || data.articles[0]?.slug;
  openArticle(first,undefined,false);
  document.querySelector(".workspace").inert = false;
} catch {
  notice("Učitavanje nije uspjelo. Osvježite stranicu.",true);
}
