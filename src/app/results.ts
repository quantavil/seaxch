/**
 * The list under the search box, in the order a reader wants it: their own sites, then FMHY's topic lists,
 * then single links. Enter goes to their own site when the query is how it is spelled, otherwise to the web.
 */
import { engineUrl } from "../shared/engines";
import { groupIndex } from "../shared/groups";
import { fmtCount as fmt } from "../shared/pages";
import { groupSvg } from "../shared/svg";
import { getIx, getTopicIx } from "./catalog";
import { defaultEngine } from "./dock";
import { $, el } from "./dom";
import { best, isPick, type Row, type Topic } from "./model";
import { anchor, openUrl } from "./nav";
import { plate } from "./plate";
import { rowEl } from "./render";
import { search, type Hit } from "./search";
import { addRecent, prefs } from "./store";
import { fetchSuggestions } from "./suggest";
import { searchTopics } from "./topics";
import { mine, type Mine } from "./yours";

const q = $<HTMLInputElement>("q");
const st = $("st");
const list = $("list");
const more = $("more");

const PAGE = 30;
const TOPIC_LINKS = 3;
const SUGGEST_DELAY_MS = 120;

let limit = PAGE;
export const resetLimit = () => (limit = PAGE);
export const growLimit = () => (limit += 60);

/** Arrow-key selection, by element: suggestions arriving later add rows without moving it. */
let selected: HTMLElement | null = null;
/** What Enter does for a row (`tab`: Ctrl/Cmd held). */
const actions = new WeakMap<Element, (tab: boolean) => void>();
/** There are results on screen: the status line says what Enter would do right now. */
let found = false;

function status(): void {
  if (!found) return;
  const name = selected?.querySelector(".n, .ext-link")?.textContent;
  st.textContent = name ? `Enter opens ${name}` : `Enter searches ${defaultEngine().n}`;
}

function select(li: HTMLElement | null, scroll = true): void {
  if (selected) {
    selected.classList.remove("on");
    selected.setAttribute("aria-selected", "false");
  }
  selected = li;
  if (li) {
    li.classList.add("on");
    li.setAttribute("aria-selected", "true");
    q.setAttribute("aria-activedescendant", li.id);
    if (scroll) li.scrollIntoView({ block: "nearest" });
  } else {
    q.removeAttribute("aria-activedescendant");
  }
  status();
}

/** Forget the selection (the query changed under it, so Enter must not act on a stale row). */
export const clearSelection = () => select(null);

function option<T extends HTMLElement>(li: T, id: string): T {
  li.setAttribute("role", "option");
  li.id = id;
  li.setAttribute("aria-selected", "false");
  return li;
}

/** A link row: Enter opens it and remembers it in Lately. */
function linkRow(id: string, li: HTMLLIElement, u: string, n: string, h: string): HTMLLIElement {
  actions.set(li, (tab) => {
    addRecent(u, n, h);
    openUrl(u, tab);
  });
  return option(li, id);
}
const hitRow = (r: Row, id: string) => linkRow(id, rowEl(r, { host: true }), r.u, r.n, r.h);

function mineRow(m: Mine, i: number): HTMLLIElement {
  const li = el("li", "r mine");
  const a = anchor(m.u, "n", m.n);
  li.append(plate(m.u, m.n), a, el("span", "host", m.h));
  return linkRow(`me-${i}`, li, m.u, m.n, m.h);
}

/** A topic's heading row: opens the whole list on its page. */
function topicRow(t: Topic, i: number): HTMLLIElement {
  const li = el("li", "r topic-row");
  const hash = `#${t.pk}?sec=${t.id}`;
  const a = el("a", "ext-link", t.sb || t.sc);
  a.href = hash;
  const glyph = el("span", "gl");
  glyph.innerHTML = groupSvg(groupIndex(t.pk), 18);
  li.append(glyph, a, el("span", "crumb", t.pn), el("span", "all", `All ${fmt(t.rows.length)} \u203a`));
  const go = () => {
    q.value = "";
    if (location.hash === hash) dispatchEvent(new HashChangeEvent("hashchange"));
    else location.hash = hash;
  };
  actions.set(li, go);
  li.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey) return; // the anchor opens it in a new tab
    e.preventDefault();
    go();
  });
  return option(li, `th-${i}`);
}

/** A row that sends a query to a search engine. Its link is not `a.n`, so Lately never records it. */
function webRow(id: string, text: string, url: string): HTMLLIElement {
  const li = option(el("li", "r ext-row"), id);
  const a = anchor(url, "ext-link", text);
  a.dir = "auto";
  li.append(a);
  const go = (tab: boolean) => void openUrl(url, tab);
  actions.set(li, go);
  li.addEventListener("click", (e) => {
    if (!(e.target as HTMLElement).closest("a")) go(false);
  });
  return li;
}

/** Section caption inside the list: not an option, so arrow keys skip it. */
const caption = (text: string, cls = "") => {
  const li = el("li", cls ? `lbl ${cls}` : "lbl", text);
  li.setAttribute("role", "presentation");
  return li;
};
const optionRows = () => [...list.querySelectorAll<HTMLElement>("[role=option]")];

// ---------- suggestions ----------
let sugTimer = 0;
let sugSeen = 0;
/** Last answer, so typing on narrows it at once instead of blanking the rows until the next reply */
let sugLast: string[] = [];

function showSuggestions(items: string[]): void {
  const old = [...list.querySelectorAll<HTMLElement>(".sg, .sg-lbl")];
  const at = selected?.classList.contains("sg") ? old.filter((li) => li.classList.contains("sg")).indexOf(selected) : -1;
  for (const li of old) li.remove();
  for (const g of list.querySelectorAll(".blk:empty")) g.remove();
  if (!items.length) return;
  const engine = defaultEngine();
  const rows = items.slice(0, 5).map((s, i) => {
    const li = webRow(`sg-${i}`, s, engineUrl(engine, s));
    li.classList.add("sg");
    return li;
  });
  // below the reader's own sites, above the directory
  const after = [...list.querySelectorAll(".r.mine")].at(-1);
  const box = document.createDocumentFragment();
  box.append(caption(`Suggestions \u00b7 ${engine.n}`, "sg-lbl"), ...rows);
  if (list.querySelector(".r:not(.ext-row):not(.mine)") && !list.querySelector(".lbl:not(.sg-lbl)")) box.append(caption("From FMHY", "sg-lbl"));
  const group = el("ul", "blk");
  group.setAttribute("role", "group");
  group.append(box);
  const mineBlock = after?.closest(".blk");
  if (mineBlock) mineBlock.after(group);
  else list.prepend(group);
  list.hidden = false;
  q.setAttribute("aria-expanded", "true");
  if (at >= 0) select(rows[at] ?? null, false);
}

function refreshSuggestions(term: string): void {
  clearTimeout(sugTimer);
  const seen = ++sugSeen;
  if (!prefs.suggest) return;
  const lower = term.toLowerCase();
  if (sugLast.length) showSuggestions(sugLast.filter((s) => s.toLowerCase().startsWith(lower) && s.toLowerCase() !== lower));
  sugTimer = window.setTimeout(async () => {
    const items = await fetchSuggestions(prefs.suggest, term);
    if (seen !== sugSeen || q.value.trim() !== term || !items.length) return; // typed on, cleared or turned off meanwhile
    sugLast = items;
    showSuggestions(items);
  }, SUGGEST_DELAY_MS);
}

// ---------- the list ----------
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export function showResults(term: string): void {
  const r = search(getIx(), term, { star: prefs.star, nsfw: prefs.nsfw }, limit);
  const own = mine(term);
  const topics = searchTopics(getTopicIx(), term, (t) => (prefs.nsfw || !t.rows[0]!.ns) && (!prefs.star || t.rows.some(isPick)));
  const shown = new Set(own.map((m) => m.u));
  let hits: Hit[] = r.hits.filter((h) => !shown.has(h.r.u));

  const blocks: { title: string; rows: HTMLLIElement[]; g?: number }[] = [];
  if (own.length) blocks.push({ title: "Your sites", rows: own.map(mineRow) });

  // someone who spells a name out wants that link before any list about it (a pick, so that an app
  // literally called "Screen Recorder" does not outrank the list of screen recorders)
  // Not when the reader's own site already answers to that name.
  const named = own.some((m) => squash(m.n) === squash(term));
  const exact = !named && hits[0] && squash(hits[0].r.n) === squash(term) && (isPick(hits[0].r) || !topics.length) ? hits[0] : undefined;
  if (exact) {
    shown.add(exact.r.u);
    blocks.push({ title: "Best match", rows: [hitRow(exact.r, "sr-top")] });
  }

  topics.forEach((t, i) => {
    const picks = best(t.rows)
      .filter((row) => !shown.has(row.u) && (!prefs.star || isPick(row)))
      .slice(0, TOPIC_LINKS);
    for (const row of picks) shown.add(row.u);
    const rows = [topicRow(t, i), ...picks.map((row, n) => hitRow(row, `tp-${i}-${n}`))];
    blocks.push({ title: "", g: groupIndex(t.pk), rows });
  });

  hits = hits.filter((h) => !shown.has(h.r.u));
  if (hits.length) blocks.push({ title: blocks.length ? "More matches" : "", rows: hits.map((h, i) => hitRow(h.r, `sr-${i}`)) });

  selected = null;
  q.removeAttribute("aria-activedescendant");
  st.hidden = false;
  list.replaceChildren(
    ...blocks.map((b) => {
      const group = el("ul", b.g === undefined ? "blk" : "blk ans");
      group.setAttribute("role", "group");
      if (b.g !== undefined) group.dataset.i = String(b.g);
      group.append(...(b.title ? [caption(b.title)] : []), ...b.rows);
      return group;
    }),
  );
  list.hidden = !blocks.length;
  q.setAttribute("aria-expanded", String(!!blocks.length));
  more.hidden = r.total <= r.hits.length;

  found = !!blocks.length;
  st.classList.toggle("empty", !found);
  if (!found) st.textContent = `Nothing in FMHY matches \u201c${term}\u201d. Enter searches ${defaultEngine().n}.`;
  else {
    status();
    if (own[0]?.strong) select(list.querySelector<HTMLElement>("#me-0"), false);
  }
  refreshSuggestions(term);
}

/**
 * Arrows walk the rows (Up from the first row goes back to the typed text), Enter acts, Escape clears.
 * `flush` renders a search still waiting on its debounce, so Enter never acts on the previous query.
 */
export function bindResultKeys(onClear: () => void, flush: () => void): void {
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      flush();
      const rows = optionRows();
      if (list.hidden || !rows.length) return;
      e.preventDefault();
      const next = (selected ? rows.indexOf(selected) : -1) + (e.key === "ArrowDown" ? 1 : -1);
      select(next < 0 ? null : rows[Math.min(rows.length - 1, next)]!);
    } else if (e.key === "Enter" && !e.isComposing) {
      const term = q.value.trim();
      if (!term) return;
      e.preventDefault();
      flush();
      const tab = e.ctrlKey || e.metaKey;
      const act = selected && actions.get(selected);
      if (act) act(tab);
      else openUrl(engineUrl(defaultEngine(), term), tab);
    } else if (e.key === "Escape") {
      if (q.value) {
        q.value = "";
        onClear();
      } else {
        q.blur();
      }
    }
  });
}
