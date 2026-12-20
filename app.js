// All work: triage view. Reads data/*.json, derives groups from due + status + today.
const STATUS_LABELS = { todo: "To do", in_progress: "In progress", client_review: "Client review", blocked: "Blocked", done: "Done" };
const PRI = { urgent: 0, high: 1, normal: 2, low: 3 };
const SOON_DAYS = 3, CAP = 20;
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const BUCKETS = [
  { key: "attention", title: "Late or blocked", hint: "Overdue, or stuck until someone unblocks it" },
  { key: "soon", title: "Due in the next 3 days", hint: "Coming up, not late yet" },
  { key: "waiting", title: "Waiting on the client", hint: "In client review, nothing due soon" },
  { key: "later", title: "Later", hint: "Due after 3 days" },
  { key: "done", title: "Done", hint: "Finished" },
];
const CLOSED_BY_DEFAULT = new Set(["later", "done"]);
const FOCUS = {
  late: { label: "Late", sub: "Past due, not done", tone: "bad", test: (i) => i.late },
  blocked: { label: "Blocked", sub: "Stuck until unblocked", tone: "bad", test: (i) => i.blocked },
  soon: { label: "Due soon", sub: "Within 3 days", tone: "warn", test: (i) => i.soon },
  waiting: { label: "Waiting on client", sub: "In client review", tone: "calm", test: (i) => i.waiting },
};
const bucketOf = (i) => (i.done ? "done" : i.late || i.blocked ? "attention" : i.soon ? "soon" : i.waiting ? "waiting" : "later");

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dayNum = (iso) => Date.parse(iso + "T00:00:00Z") / 864e5;
const fmt = (iso) => { const d = new Date(iso + "T00:00:00Z"); return `${DOW[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };

const DEFAULTS = { q: "", client: "", owner: "", priority: "", focus: "", group: "triage", sort: "due", data: "normal" };
const params = new URLSearchParams(location.search);
const state = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, params.get(k) || d]));
if (!["triage", "client", "flat"].includes(state.group)) state.group = "triage";
if (!["normal", "empty", "x5"].includes(state.data)) state.data = "normal";
if (!FOCUS[state.focus]) state.focus = "";

const overrides = {}, expanded = {};
const PEOPLE = {};
let raw, clients = [], today = "", ALL = [], builtFor = "";

function enrich(i) {
  const left = dayNum(i.due) - dayNum(today), done = i.status === "done";
  return { ...i, left, done, late: !done && left < 0, blocked: i.status === "blocked", soon: !done && left >= 0 && left <= SOON_DAYS, waiting: i.status === "client_review" };
}
function buildAll() {
  if (builtFor === state.data) return;
  builtFor = state.data;
  if (state.data === "empty") { ALL = []; return; }
  const reps = state.data === "x5" ? 5 : 1, out = [];
  for (let k = 0; k < reps; k++) for (const i of raw.items) out.push(enrich(k ? { ...i, id: `WRD-${+i.id.split("-")[1] + k * 100}` } : i));
  ALL = out;
}

const dueLabel = (i) => {
  if (i.done) return fmt(i.due).split(", ")[1];
  if (i.left < 0) return `${-i.left}d late`;
  if (i.left === 0) return "Today";
  if (i.left === 1) return "Tomorrow";
  return i.left <= 6 ? `in ${i.left}d` : fmt(i.due).split(", ")[1];
};
const avatar = (o) => { const p = PEOPLE[o], full = p ? `${p.name}, ${p.role}` : o; return `<span class="av" title="${esc(full)}">${esc(o)}<span class="sr">${esc(full)}</span></span>`; };

function row(i) {
  const cls = ["row", i.late && "is-late", i.blocked && "is-blocked", i.done && "is-done"].filter(Boolean).join(" ");
  return `<li class="${cls}">
    <div class="due ${i.late ? "late" : i.soon ? "soon" : ""}"><b>${dueLabel(i)}</b><span>${fmt(i.due)}</span></div>
    <div class="what"><p class="title">${esc(i.title)}</p>
      <p class="meta"><span class="id">${esc(i.id)}</span><span>${esc(i.client)}</span><span>${esc(i.brand)}</span><span>${esc(i.type)}</span></p></div>
    <span class="status ${i.status}">${STATUS_LABELS[i.status]}</span>
    <span class="pri ${i.priority}">${i.priority}</span>
    <span class="owners">${i.owners.map(avatar).join("")}</span>
  </li>`;
}

const cmp = (a, b) => state.sort === "priority"
  ? PRI[a.priority] - PRI[b.priority] || a.due.localeCompare(b.due)
  : a.due.localeCompare(b.due) || PRI[a.priority] - PRI[b.priority];

function groupsFor(list, pool) {
  if (state.group === "flat") return [{ key: "all", title: "All work", items: [...list].sort(cmp), flat: true }];
  if (state.group === "client") return clients.map((c) => ({ key: "c:" + c.name, title: c.name, hint: c.brands.join(" · "), items: list.filter((i) => i.client === c.name).sort(cmp) }));
  return BUCKETS.map((b) => ({ ...b, items: list.filter((i) => bucketOf(i) === b.key).sort(cmp) }));
}
const filtersActive = () => !!(state.q || state.client || state.owner || state.priority || state.focus);
const isOpen = (key) => (key in overrides ? overrides[key] : !(CLOSED_BY_DEFAULT.has(key) && state.group === "triage" && !filtersActive()));

function renderGroup(g, pool) {
  if (!g.items.length && !(g.key === "attention" && pool.length && !state.focus && state.group === "triage")) return "";
  const open = g.flat || isOpen(g.key), shown = expanded[g.key] ? g.items.length : Math.min(CAP, g.items.length);
  const late = g.key === "attention" || g.flat ? 0 : g.items.filter((i) => i.late).length;
  const rows = g.items.length ? `<ul class="rows">${g.items.slice(0, shown).map(row).join("")}</ul>` : `<p class="clear">All clear. Nothing is late or blocked.</p>`;
  const more = g.items.length > shown ? `<button class="more" data-more="${esc(g.key)}">Show ${g.items.length - shown} more</button>` : "";
  const head = g.flat ? "" : `<h2><button class="gh" data-key="${esc(g.key)}" aria-expanded="${open}"><span class="chev"></span><span class="gt">${esc(g.title)}</span><span class="count">${g.items.length}</span>${late ? `<span class="badge-late">${late} late</span>` : ""}<span class="gd">${esc(g.hint || "")}</span></button></h2>`;
  return `<section class="group g-${g.key.replace(/\W/g, "")}">${head}<div class="body" ${open ? "" : "hidden"}>${rows}${more}</div></section>`;
}

function render() {
  buildAll();
  const q = state.q.trim().toLowerCase();
  const pool = ALL.filter((i) => (!state.client || i.client === state.client) && (!state.owner || i.owners.includes(state.owner)) && (!state.priority || i.priority === state.priority) && (!q || `${i.id} ${i.title} ${i.client} ${i.brand} ${i.type}`.toLowerCase().includes(q)));
  const list = state.focus ? pool.filter(FOCUS[state.focus].test) : pool;

  const nClients = new Set(ALL.map((i) => i.client)).size;
  $("#subtitle").textContent = !ALL.length ? `No work to show · today is ${fmt(today)}`
    : `${list.length === ALL.length ? `${ALL.length} jobs` : `Showing ${list.length} of ${ALL.length} jobs`} across ${nClients} clients · today is ${fmt(today)}`;

  $("#chips").innerHTML = Object.entries(FOCUS).map(([k, f]) => {
    const n = pool.filter(f.test).length;
    return `<button class="chip ${f.tone} ${n ? "" : "zero"}" data-focus="${k}" aria-pressed="${state.focus === k}" ${ALL.length ? "" : "disabled"}><span class="n">${n}</span><span class="l">${f.label}</span><span class="s">${f.sub}</span></button>`;
  }).join("");

  let html;
  if (!ALL.length) html = `<div class="empty"><h2>No work yet</h2><p>There are no jobs in the tracker. New jobs will show up here, grouped by what needs attention first.</p></div>`;
  else if (!list.length) html = `<div class="empty"><h2>No jobs match</h2><p>Nothing fits the current filters.</p><button class="link-btn" data-clear>Clear filters</button></div>`;
  else html = groupsFor(list, pool).map((g) => renderGroup(g, pool)).join("");
  $("#groups").innerHTML = html;

  $("#q").value = state.q;
  for (const [id, k] of [["#f-client", "client"], ["#f-owner", "owner"], ["#f-priority", "priority"], ["#f-sort", "sort"]]) $(id).value = state[k];
  document.querySelectorAll("[data-group]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.group === state.group));
  document.querySelectorAll("[data-data]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.data === state.data));
  document.querySelectorAll("[data-client]").forEach((b) => b.classList.toggle("is-active", b.dataset.client === state.client));
  $("#clear").hidden = !filtersActive();
  $("#toolbar").classList.toggle("is-off", !ALL.length);

  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) if (v && v !== DEFAULTS[k]) p.set(k, v);
  history.replaceState(null, "", p.toString() ? `?${p}` : location.pathname);
}

const set = (patch) => { Object.assign(state, patch); render(); };
const clearFilters = () => set({ q: "", client: "", owner: "", priority: "", focus: "" });

function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem("theme", t); } catch (e) {} syncTheme(); }
function syncTheme() { const dark = document.documentElement.dataset.theme === "dark"; document.querySelectorAll("[data-theme-toggle]").forEach((b) => { b.textContent = dark ? "Light theme" : "Dark theme"; }); }

function wire() {
  $("#q").addEventListener("input", (e) => set({ q: e.target.value }));
  $("#q").addEventListener("input", () => { const el = $("#q"); el.focus(); });
  for (const [id, k] of [["#f-client", "client"], ["#f-owner", "owner"], ["#f-priority", "priority"], ["#f-sort", "sort"]]) $(id).addEventListener("change", (e) => set({ [k]: e.target.value }));
  $("#clear").addEventListener("click", clearFilters);
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.focus) set({ focus: state.focus === t.dataset.focus ? "" : t.dataset.focus });
    else if (t.dataset.group) set({ group: t.dataset.group });
    else if (t.dataset.data) set({ data: t.dataset.data });
    else if (t.dataset.key) { overrides[t.dataset.key] = !isOpen(t.dataset.key); render(); }
    else if (t.dataset.more) { expanded[t.dataset.more] = true; render(); }
    else if (t.hasAttribute("data-clear")) clearFilters();
    else if (t.hasAttribute("data-client")) { set({ client: t.dataset.client }); document.body.classList.remove("nav-open"); }
    else if (t.hasAttribute("data-theme-toggle")) setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
  $("#menu").addEventListener("click", () => { const o = document.body.classList.toggle("nav-open"); $("#menu").setAttribute("aria-expanded", o); });
  $("#scrim").addEventListener("click", () => document.body.classList.remove("nav-open"));
  syncTheme();
}

async function main() {
  try {
    const [w, p] = await Promise.all(["data/work-items.json", "data/people-and-clients.json"].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); })));
    raw = w; today = w.today; clients = p.clients;
    p.people.forEach((x) => (PEOPLE[x.initials] = x));
    $("#f-client").innerHTML = `<option value="">All clients</option>` + clients.map((c) => `<option>${esc(c.name)}</option>`).join("");
    $("#f-owner").innerHTML = `<option value="">Anyone</option>` + p.people.map((x) => `<option value="${esc(x.initials)}">${esc(x.name)} (${esc(x.role)})</option>`).join("");
    $("#client-links").innerHTML = clients.map((c) => `<button class="nav-link" data-client="${esc(c.name)}">${esc(c.name)}</button>`).join("");
    wire(); render();
  } catch (err) {
    $("#groups").innerHTML = `<div class="empty"><h2>Couldn't load the data</h2><p>Open this page from a web server (not file://). Failed: ${esc(err.message)}</p></div>`;
  }
}
main();
