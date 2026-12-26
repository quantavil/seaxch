/**
 * The search overlay, after FMHY's: one card per list that matched, headed by where FMHY keeps it, holding
 * whole lines with the typed words marked. A home page adds the reader's own sites, suggestions and the web.
 *
 * Order: your sites, suggestions, the list a spelled-out name is on, FMHY's lists for the job typed, then
 * the lists single links came from. ↑↓ moves between cards, ←→ through a card's lines, Enter opens.
 */
import { engineUrl } from "../shared/engines";
import { canon, hostOf, urlKeys } from "../shared/links";
import { fmtCount as fmt } from "../shared/pages";
import { typedUrl } from "./address";
import { getIx, getTopicIx } from "./catalog";
import { defaultEngine } from "./dock";
import { $, el } from "./dom";
import { best, isPick, squash, type Row, type Topic } from "./model";
import { anchor, openUrl } from "./nav";
import { shelf } from "./pins";
import { plate } from "./plate";
import { icon, lineEl, marked, termsRe } from "./render";
import { search } from "./search";
import { forgetSection } from "./section-view";
import { addRecent, prefs } from "./store";
import { fetchSuggestions } from "./suggest";
import { searchTopics } from "./topics";
import { mine, type Mine } from "./yours";

const q = $<HTMLInputElement>("q");
const st = $("st");
const list = $("list");
const more = $("more");
const empty = $("empty");
const fchips = $("fchips");

/** Cards on screen before "Show more". */
const PAGE = 16;
const SUGGEST_DELAY_MS = 120;

let limit = PAGE;
/** Page key of the category chip in use, "" for all. */
let filter = "";
export const resetLimit = () => {
  limit = PAGE;
  filter = "";
};
export const growLimit = () => (limit += PAGE);

/** The arrow-key selection: a line, or a card's heading when only headings are shown. */
let selected: HTMLElement | null = null;
/** What Enter does for an option (`tab`: Ctrl/Cmd held). */
const actions = new WeakMap<Element, (tab: boolean) => void>();
let found = false;
let ids = 0;

const cardOf = (o: Element) => o.closest<HTMLElement>(".card")!;
const linesOf = (card: Element) => [...card.querySelectorAll<HTMLElement>("[role=option]")];

/** What Enter does with nothing selected. */
const enterDoes = (term: string) => (typedUrl(term) ? `opens ${term}` : `searches ${defaultEngine().n}`);

function status(): void {
  if (!found) return;
  const name = selected?.querySelector(".n, .ext-link, .path")?.textContent;
  st.textContent = name ? `Enter opens ${name}` : `Enter ${enterDoes(q.value.trim())}`;
}

function select(option: HTMLElement | null, scroll = true): void {
  if (selected) {
    selected.classList.remove("on");
    selected.setAttribute("aria-selected", "false");
    cardOf(selected)?.classList.remove("on");
  }
  selected = option;
  if (option) {
    const card = cardOf(option);
    option.classList.add("on");
    option.setAttribute("aria-selected", "true");
    card.classList.add("on");
    q.setAttribute("aria-activedescendant", option.id);
    // the current line of the card moves with the selection
    const lines = linesOf(card);
    for (const l of lines) l.classList.toggle("cur", l === option);
    const at = card.querySelector(".at");
    if (at) at.textContent = `${lines.indexOf(option) + 1}/${lines.length}`;
    if (scroll) {
      card.scrollIntoView({ block: "nearest" });
      option.scrollIntoView({ block: "nearest" });
      const box = card.querySelector(".lines");
      if (box) clip(box);
    }
  } else {
    q.removeAttribute("aria-activedescendant");
  }
  status();
}

/** A list cut off below fades out there. */
const clip = (lines: Element) => lines.classList.toggle("clip", lines.scrollHeight - lines.scrollTop - lines.clientHeight > 1);

/** Forget the selection (the query changed under it, so Enter must not act on a stale row). */
export const clearSelection = () => select(null);

/** Step through one card's lines, wrapping. */
function cycle(card: HTMLElement, step: number): void {
  const lines = linesOf(card);
  const at = Math.max(0, lines.findIndex((l) => l.classList.contains("cur")));
  select(lines[(at + step + lines.length) % lines.length]!);
}

function option<T extends HTMLElement>(node: T, run: (tab: boolean) => void): T {
  node.setAttribute("role", "option");
  node.setAttribute("aria-selected", "false");
  node.id = `o${++ids}`;
  actions.set(node, run);
  return node;
}

/** A link line: Enter opens it and remembers it in Recent. */
function linkOption(li: HTMLLIElement, u: string, n: string, h: string): HTMLLIElement {
  return option(li, (tab) => {
    addRecent(u, n, h);
    openUrl(u, tab);
  });
}

/** A typed address is a visit like any other; a saved site keeps the name it has. */
function openTyped(url: string, tab: boolean): void {
  const saved = [...shelf(), ...prefs.recents].find((s) => canon(s[0]) === canon(url));
  addRecent(url, saved?.[1] ?? hostOf(url), hostOf(url));
  openUrl(url, tab);
}

/** `flat`: a short list the arrows walk line by line, not a FMHY list they step over whole. */
function cardEl(label: string, head: Node, cls = ""): { card: HTMLElement; bar: HTMLElement; lines: HTMLUListElement } {
  const card = el("div", cls ? `card ${cls}` : "card");
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", label);
  const bar = el("div", "card-h");
  bar.append(head);
  const lines = el("ul", "lines");
  lines.setAttribute("role", "none");
  card.append(bar, lines);
  return { card, bar, lines };
}

function mineCard(own: Mine[]): HTMLElement {
  const { card, lines } = cardEl("Your sites", el("span", "crumb", "Your sites"), "flat mine");
  lines.append(
    ...own.map((m) => {
      const li = el("li", "ln");
      li.append(plate(m.u, m.n), anchor(m.u, "n", m.n), " - ", el("span", "host", m.h));
      return linkOption(li, m.u, m.n, m.h);
    }),
  );
  return card;
}

/** One FMHY list, holding the matching lines (or all of them, when the list itself answers the query). */
function listCard(f: Topic, re: RegExp | undefined): HTMLElement {
  const hash = `#${f.pk}?sec=${f.id}`;
  const crumbs = [f.pn, f.sc === f.pn ? "" : f.sc, f.sb].filter(Boolean);
  const head = el("a", "crumb");
  head.href = hash;
  const path = el("span", "path");
  crumbs.forEach((c, i) => {
    if (i) path.append(el("span", "gt", "›"));
    const part = el("span", i ? "" : "pg");
    part.append(...marked(c, re));
    path.append(part);
  });
  head.append("# ", icon(f.pk, 16), path);

  const go = () => {
    q.value = "";
    forgetSection(); // jump there even if the address already names it
    if (location.hash === hash) dispatchEvent(new HashChangeEvent("hashchange"));
    else location.hash = hash;
  };
  head.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // the anchor opens it elsewhere
    e.preventDefault();
    go();
  });

  const { card, bar, lines } = cardEl(crumbs.join(" › "), head);
  card.dataset.page = f.pk;
  if (!prefs.detail) {
    bar.append(el("span", "num", `${fmt(f.rows.length)} ${f.rows.length === 1 ? "link" : "links"}`));
    lines.remove();
    option(head, go);
    return card;
  }
  lines.append(...f.rows.map((r) => linkOption(lineEl(r, re), r.u, r.n, r.h)));
  lines.firstElementChild?.classList.add("cur");
  if (f.rows.length > 1) {
    const pager = el("div", "pager");
    const step = (text: string, label: string, by: number) => {
      const b = el("button", "", text);
      b.type = "button";
      b.setAttribute("aria-label", label);
      b.addEventListener("click", () => cycle(card, by));
      return b;
    };
    pager.append(step("‹", "Previous match", -1), el("span", "at", `1/${f.rows.length}`), step("›", "Next match", 1));
    bar.append(pager);
  }
  return card;
}

// ---------- suggestions ----------
let sugTimer = 0;
let sugSeen = 0;
/** Last answer and which engine gave it, so typing on narrows it at once instead of blanking the rows until the next reply */
let sugLast: string[] = [];
let sugEngine = "";

/** A line that sends a query to a search engine. Its link is not `a.n`, so Recent never records it. */
function webLine(text: string, url: string): HTMLLIElement {
  const li = el("li", "ln sg");
  const a = anchor(url, "ext-link", text);
  a.dir = "auto";
  li.append(a);
  return option(li, (tab) => openUrl(url, tab));
}

function showSuggestions(items: string[]): void {
  const old = list.querySelector(".card.sgs");
  const at = old && selected && old.contains(selected) ? linesOf(old).indexOf(selected) : -1;
  old?.remove();
  if (!items.length) return;
  const engine = defaultEngine();
  const { card, lines } = cardEl(`Suggestions from ${engine.n}`, el("span", "crumb", `Suggestions · ${engine.n}`), "flat sgs");
  lines.append(...items.slice(0, 5).map((s) => webLine(s, engineUrl(engine, s))));
  // below the reader's own sites, above the directory
  const own = list.querySelector(".card.mine");
  if (own) own.after(card);
  else list.prepend(card);
  const wasHidden = list.hidden;
  list.hidden = false;
  empty.hidden = true;
  q.setAttribute("aria-expanded", "true");
  if (wasHidden) {
    found = true;
    status();
  }
  if (at >= 0) select(linesOf(card)[at] ?? null, false);
}

function refreshSuggestions(term: string): void {
  clearTimeout(sugTimer);
  const seen = ++sugSeen;
  if (prefs.suggest !== sugEngine) {
    sugEngine = prefs.suggest;
    sugLast = [];
  }
  // an address is not a search: keep it away from the engine
  if (!prefs.suggest || /^https?:/i.test(term) || typedUrl(term)) return;
  const lower = term.toLowerCase();
  if (sugLast.length) showSuggestions(sugLast.filter((s) => s.toLowerCase().startsWith(lower) && s.toLowerCase() !== lower));
  sugTimer = window.setTimeout(async () => {
    const items = await fetchSuggestions(prefs.suggest, term);
    if (seen !== sugSeen || q.value.trim() !== term || !items.length) return; // typed on, cleared or turned off meanwhile
    sugLast = items;
    showSuggestions(items);
  }, SUGGEST_DELAY_MS);
}

// ---------- the lists that matched ----------
function matches(term: string, own: Mine[]): Topic[] {
  const filters = { star: prefs.star, nsfw: prefs.nsfw };
  const hits = search(getIx(), term, filters, 1500);
  const topics = searchTopics(getTopicIx(), term, (t) => (prefs.nsfw || !t.rows[0]!.ns) && (!prefs.star || t.rows.some(isPick)));
  const seen = new Set(own.map((m) => urlKeys(m.u).k));
  const byId = new Map<string, Topic>();
  const out: Topic[] = [];
  const cardFor = (r: Pick<Row, "pk" | "pn" | "id" | "sc" | "sb">) => {
    const key = `${r.pk} ${r.id}`;
    let f = byId.get(key);
    if (!f) {
      f = { pk: r.pk, pn: r.pn, id: r.id, sc: r.sc, sb: r.sb, rows: [] };
      byId.set(key, f);
      out.push(f);
    }
    return f;
  };

  // a list that answers the job typed shows all of itself, picks first
  for (const t of topics) {
    const rows = best(t.rows).filter((r) => !seen.has(r.k) && (!prefs.star || isPick(r)));
    if (!rows.length) continue;
    cardFor(t.rows[0]!).rows.push(...rows);
    for (const r of rows) seen.add(r.k);
  }
  const answered = out.length;
  for (const r of hits) {
    if (seen.has(r.k)) continue;
    seen.add(r.k);
    cardFor(r).rows.push(r);
  }

  // someone who spells a name out wants that link before any list about it (a pick, so that an app
  // literally called "Screen Recorder" does not outrank the list of screen recorders).
  // Not when the reader's own site already answers to that name.
  const want = squash(term);
  const top = hits[0];
  const named = own.some((m) => squash(m.n) === want);
  if (!named && top && squash(top.n) === want && (isPick(top) || !answered)) {
    const i = out.findIndex((f) => f.rows.some((r) => r.k === top.k));
    if (i >= 0) {
      const [f] = out.splice(i, 1);
      f!.rows.sort((a, b) => +(b.k === top.k) - +(a.k === top.k));
      out.unshift(f!);
    }
  }
  return out;
}

/** The category chips: how many lists each page has among the matches. */
function renderChips(all: Topic[], term: string): void {
  const pages = new Map<string, { pn: string; n: number }>();
  for (const f of all) {
    const p = pages.get(f.pk) ?? pages.set(f.pk, { pn: f.pn, n: 0 }).get(f.pk)!;
    p.n++;
  }
  if (!pages.has(filter)) filter = "";
  // rebuilding must not lose the keyboard's place or the row's scroll
  const focused = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(".fchip")?.dataset.k;
  const scrolled = fchips.scrollLeft;
  fchips.replaceChildren(
    ...[...pages].sort((a, b) => b[1].n - a[1].n).map(([pk, p]) => {
      const b = el("button", "fchip", p.pn);
      b.type = "button";
      b.dataset.k = pk;
      b.append(el("small", "", String(p.n)));
      b.setAttribute("aria-pressed", String(filter === pk));
      b.addEventListener("click", () => {
        filter = filter === pk ? "" : pk;
        limit = PAGE;
        showResults(term);
      });
      return b;
    }),
  );
  fchips.hidden = pages.size < 2;
  fchips.scrollLeft = scrolled;
  if (focused) fchips.querySelector<HTMLElement>(`[data-k="${focused}"]`)?.focus();
}

// the row scrolls sideways with no scrollbar: let a plain mouse wheel move it
fchips.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.deltaX || fchips.scrollWidth <= fchips.clientWidth) return;
    e.preventDefault();
    fchips.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  },
  { passive: false },
);

export function showResults(term: string): void {
  const re = termsRe(term);
  const own = mine(term);
  const all = matches(term, own);
  renderChips(all, term);
  const inFilter = filter ? all.filter((f) => f.pk === filter) : all;
  const shown = inFilter.slice(0, limit);

  selected = null;
  q.removeAttribute("aria-activedescendant");
  const cards = shown.map((f) => listCard(f, re));
  cards[0]?.classList.add("first");
  list.replaceChildren(...(own.length && !filter ? [mineCard(own)] : []), ...cards);
  list.hidden = !list.childElementCount;
  for (const u of list.querySelectorAll(".lines")) clip(u);
  q.setAttribute("aria-expanded", String(!list.hidden));
  // no lists, nothing to count or to switch between views of
  $("meta").hidden = !all.length;
  $("count").textContent = `Showing ${fmt(shown.length)} of ${fmt(inFilter.length)} ${inFilter.length === 1 ? "list" : "lists"}`;
  $("detail").setAttribute("aria-pressed", String(prefs.detail));
  more.hidden = inFilter.length <= shown.length;

  found = !list.hidden;
  empty.hidden = found;
  if (!found) {
    empty.textContent = `Nothing in FMHY matches “${term}”. Enter ${enterDoes(term)}.`;
    st.textContent = `No matches. Enter ${enterDoes(term)}`;
  } else {
    status();
    // a whole address goes where it says, not to a saved page that starts the same way
    if (own[0]?.strong && !filter && !typedUrl(term)) select(list.querySelector<HTMLElement>(".mine [role=option]"), false);
  }
  refreshSuggestions(term);
}

/** Take the results off the screen (the box is empty). */
export function hideResults(): void {
  clearTimeout(sugTimer);
  sugSeen++;
  selected = null;
  found = false;
  list.replaceChildren();
  list.hidden = true;
  fchips.replaceChildren();
  st.textContent = "";
  q.setAttribute("aria-expanded", "false");
  q.removeAttribute("aria-activedescendant");
}

/** What ↑↓ step through: every line of a short list, but one stop per FMHY list. */
const stops = () =>
  [...list.children].flatMap((card) => {
    const lines = linesOf(card);
    return card.classList.contains("flat") ? lines : lines.filter((l, i) => l.classList.contains("cur") || (!i && !card.querySelector(".cur")));
  });

/**
 * ↑↓ walk the cards (Up from the first goes back to the typed text), ←→ a card's lines, Enter acts,
 * Escape clears. `flush` renders a search still waiting on its debounce, so Enter never acts on the old query.
 */
export function bindResultKeys(onClose: () => void, flush: () => void): void {
  q.addEventListener("keydown", (e) => {
    if (e.isComposing) return; // the arrows, Enter and Escape belong to the input method
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      flush();
      const all = stops();
      if (list.hidden || !all.length) return;
      e.preventDefault();
      // inside a card the selection can be any line of it: step from the card
      const from = selected ? all.findIndex((o) => o === selected || (cardOf(o) === cardOf(selected!) && !cardOf(o).classList.contains("flat"))) : -1;
      const next = from + (e.key === "ArrowDown" ? 1 : -1);
      select(next < 0 ? null : all[Math.min(all.length - 1, next)]!);
    } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && selected && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      // without a selection these stay the text cursor's keys
      const card = cardOf(selected);
      if (card.classList.contains("flat") || linesOf(card).length < 2) return;
      e.preventDefault();
      cycle(card, e.key === "ArrowRight" ? 1 : -1);
    } else if (e.key === "Enter") {
      const term = q.value.trim();
      if (!term) return;
      e.preventDefault();
      flush();
      const tab = e.ctrlKey || e.metaKey;
      const act = selected && actions.get(selected);
      const url = typedUrl(term);
      if (act) act(tab);
      else if (url) openTyped(url, tab);
      else openUrl(engineUrl(defaultEngine(), term), tab);
    } else if (e.key === "Escape") {
      if (q.value) {
        onClose();
      } else {
        q.blur();
      }
    }
  });
}
