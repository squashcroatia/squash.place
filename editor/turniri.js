const form = document.querySelector("form");
const field = key => form.elements.namedItem(key);
const status = document.querySelector("#status");
const remove = document.querySelector("#remove");
const dates = new Intl.DateTimeFormat("hr-HR", {day:"numeric", month:"long", year:"numeric", timeZone:"UTC"});
const range = ({from,to}) => dates.formatRange(new Date(from),new Date(to || from));
let index = -1;
let state;
let busy = false;

function duration() {
  const from = field("from").value;
  const to = field("to").value || from;
  field("to").min = from;
  const days = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
  document.querySelector("#duration").textContent = !from ? "" : days < 1
    ? "Završetak ne može biti prije početka."
    : range({from,to}) + " · " + days + (days % 10 === 1 && days % 100 !== 11 ? " dan" : " dana");
}
function edit(i) {
  if (busy) return;
  index = i;
  const event = state.local[i];
  form.reset();
  for (const key of ["name","city","type","from","to","href"]) field(key).value = event?.[key] || "";
  field("status").value = event?.cancelled ? "cancelled" : !event || event.tentative ? "tentative" : "confirmed";
  remove.hidden = !event;
  document.querySelector("#page-title").textContent = event ? "Uredi turnir" : "Novi turnir";
  document.querySelectorAll("#mine button").forEach((button,j) => button.toggleAttribute("aria-current",j===i));
  duration();
  status.textContent = "";
  field("name").focus();
}
function render() {
  const mine = document.querySelector("#mine");
  const imported = document.querySelector("#imported");
  mine.replaceChildren();
  imported.replaceChildren();
  if (!state.local.length) {
    const text = document.createElement("p");
    text.textContent = "Još nema ručno dodanih turnira.";
    mine.append(text);
  }
  for (const [i,event] of [...state.local,...state.imported].entries()) {
    const local = i < state.local.length;
    const link = document.createElement(local ? "button" : "a");
    if (local) link.addEventListener("click",()=>edit(i));
    else { link.href = event.href; link.target = "_blank"; link.rel = "noopener"; }
    const meta = document.createElement("small");
    meta.textContent = range(event) + " · " + event.city;
    link.append(meta,event.name + (local ? "" : " ↗"));
    (local ? mine : imported).append(link);
  }
}
async function request(action) {
  busy = true;
  form.querySelector("fieldset").disabled = true;
  document.querySelector("#new").disabled = true;
  status.className = "";
  if (action) status.textContent = "Provjeravam podatke i osvježavam testni kalendar…";
  try {
    const response = await fetch("/api/turniri", action ? {
      method:"POST", headers:{"Content-Type":"application/json","X-Editor-Token":state.token},
      body: JSON.stringify({revision:state.revision, index, ...action}),
    } : {});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    state = result;
    busy = false;
    render();
    edit(-1);
    status.textContent = action ? "Testni kalendar je ažuriran." : "";
  } catch(error) {
    status.className = "error";
    status.textContent = error.message || "Nije moguće spremiti promjene.";
  } finally {
    busy = false;
    form.querySelector("fieldset").disabled = !state;
    document.querySelector("#new").disabled = !state;
  }
}
form.addEventListener("input",duration);
document.querySelector("#new").addEventListener("click",()=>edit(-1));
remove.addEventListener("click",()=>{ if (confirm("Ukloniti ovaj turnir iz testnog kalendara?")) request({remove:true}); });
form.addEventListener("submit",e=>{
  e.preventDefault();
  const {status,href,...event} = Object.fromEntries(new FormData(form));
  event.to ||= event.from;
  if (href) event.href = href;
  event.tentative = status === "tentative";
  if (status === "cancelled") event.cancelled = true;
  request({event});
});
request();
