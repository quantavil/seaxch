/**
 * A page's own view. Every FMHY heading is one short list: its picks first, the rest one tap away. Words
 * that every link in a list repeats are said once above it, so rows show only what tells them apart.
 */
import { GROUPS, groupIndex } from "../shared/groups";
import { fmtCount as fmt, PAGES } from "../shared/pages";
import type { PageData } from "../shared/types";
import { groupSvg, searchSvg } from "../shared/svg";
import { countOf } from "./catalog";
import { $, el } from "./dom";
import { best, isPick, toTopics, type Row, type Topic } from "./model";
import { descParts, rowEl } from "./render";
import { prefs } from "./store";

/** Links shown per list before "more". */
const TOP = 5;

/** Lists the reader opened stay open for the rest of the visit. */
const opened = new Set<string>();
let observer: IntersectionObserver | null = null;
/** What the view on screen was built from */
let built: { page: PageData; key: string } | undefined;

type List = { box: HTMLElement; heading: string; rows: { el: HTMLElement; text: string }[]; key: string; more: HTMLButtonElement };
type Sec = { box: HTMLElement; name: string; lists: List[] };

/** Description parts present in every row (lists of four or more). */
function shared(rows: Row[]): string[] {
  if (rows.length < 4) return [];
  return descParts(rows[0]!).filter((p) => rows.every((r) => descParts(r).some((o) => o.toLowerCase() === p.toLowerCase())));
}

/** Show the first few, or everything that matches the filter. */
function sync(l: List, terms: string[], headingHit: boolean): number {
  const open = opened.has(l.key);
  // never fold away a single row: the button would take the space it saves
  const cut = l.rows.length <= TOP + 1 ? l.rows.length : TOP;
  let visible = 0;
  l.rows.forEach((r, i) => {
    const show = terms.length ? headingHit || terms.every((t) => r.text.includes(t)) : open || i < cut;
    r.el.hidden = !show;
    if (show) visible++;
  });
  l.more.hidden = !!terms.length || cut === l.rows.length;
  l.more.textContent = open ? "Show less" : `${fmt(l.rows.length - cut)} more`;
  l.more.setAttribute("aria-expanded", String(open));
  l.more.setAttribute("aria-label", `${open ? "Show fewer" : `Show all ${fmt(l.rows.length)}`} in ${l.heading}`);
  l.box.hidden = !visible;
  return visible;
}

function listEl(t: Topic, pageKey: string): List {
  const rows = best(t.rows);
  const common = shared(rows);
  const omit = new Set(common.map((p) => p.toLowerCase()));
  const heading = t.sb || t.sc;

  const box = el("div", "topic");
  box.id = t.id;
  if (t.sb || common.length) {
    const head = el("div", "topic-head");
    if (t.sb) head.append(el("h4", "", t.sb));
    if (common.length) head.append(el("span", "common", `All: ${common.join(" \u00b7 ")}`));
    box.append(head);
  }
  const ol = el("ol", "list");
  const items = rows.map((r) => {
    const li = rowEl(r, { omit });
    ol.append(li);
    return { el: li, text: `${r.n} ${r.d} ${r.h}`.toLowerCase() };
  });
  const more = el("button", "more");
  more.type = "button";
  box.append(ol, more);

  const l: List = { box, heading, rows: items, key: `${pageKey}:${t.id}`, more };
  more.addEventListener("click", () => {
    if (!opened.delete(l.key)) opened.add(l.key);
    sync(l, [], false);
    // the button sits at the end of the list: bring the list back when it folds above the screen
    if (!opened.has(l.key) && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "start" });
  });
  sync(l, [], false);
  return l;
}

const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: smooth(), block: "start" });

/** The section index: a rail beside the lists on wide screens, a sticky strip above them on narrow ones. */
function sectionNav(label: string, secs: Sec[]): { nav: HTMLElement; markActive: (id: string) => void } {
  const nav = el("nav", "jump");
  nav.setAttribute("aria-label", label);
  nav.hidden = secs.length < 2;
  const buttons = secs.map((s, i) => {
    const b = el("button", i ? "" : "active", s.name);
    b.type = "button";
    b.addEventListener("click", () => jump(s.box.id));
    nav.append(b);
    return b;
  });
  const markActive = (id: string) =>
    buttons.forEach((b, i) => {
      const on = secs[i]!.box.id === id;
      b.classList.toggle("active", on);
      // scroll the strip itself, never scrollIntoView: that would also scroll the page
      if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: smooth() });
    });
  return { nav, markActive };
}

/** `shown`: the view is already on screen, so an unrelated re-route must not rebuild it under the reader. */
export function showView(p: PageData, shown: boolean): void {
  const key = `${location.hash} ${prefs.star} ${prefs.newTab}`;
  if (shown && built?.page === p && built.key === key) return;
  built = { page: p, key };

  const topics = toTopics([p])
    .map((t) => (prefs.star ? { ...t, rows: t.rows.filter(isPick) } : t))
    .filter((t) => t.rows.length);

  const secs: Sec[] = [];
  for (const t of topics) {
    let s = secs.at(-1);
    if (!s || s.name !== t.sc) {
      const box = el("section", "sec");
      box.id = `group-${secs.length}`;
      if (t.sc !== p.n) box.append(el("h3", "", t.sc));
      secs.push((s = { box, name: t.sc, lists: [] }));
    }
    const l = listEl(t, p.k);
    s.lists.push(l);
    s.box.append(l.box);
  }

  const gi = groupIndex(p.k);
  $("view").dataset.i = String(gi);
  const glyph = el("span", "gl");
  glyph.innerHTML = groupSvg(gi, 26);
  const text = el("div");
  text.append(el("h2", "", p.n), el("p", "", `${fmt(countOf(p))} links`));
  const title = el("div", "page-title");
  title.append(glyph, text);

  // tabs to the other pages of the same group; a page in no group (NSFW) has none
  const group = GROUPS[gi]!;
  const siblings = group.pages.includes(p.k) ? group.pages : [];
  const sib = el("nav", "sib");
  sib.setAttribute("aria-label", group.n);
  sib.hidden = siblings.length < 2;
  for (const k of siblings) {
    const a = el("a", k === p.k ? "on" : "", PAGES.find((x) => x.k === k)!.n);
    a.href = `#${k}`;
    if (k === p.k) a.setAttribute("aria-current", "page");
    sib.append(a);
  }

  const filter = el("label", "filter");
  filter.innerHTML = searchSvg(18);
  const input = el("input");
  input.type = "search";
  input.id = "cat-q";
  input.placeholder = "Filter this page";
  input.setAttribute("aria-label", `Filter ${p.n}`);
  input.autocomplete = "off";
  input.spellcheck = false;
  filter.append(input);

  const head = el("div", "page-head");
  head.append(title, filter);

  const none = el("p", "none");
  none.hidden = true;
  const everywhere = el("button", "btn", "Search all of FMHY and the web");
  everywhere.type = "button";
  everywhere.addEventListener("click", () => {
    const q = $<HTMLInputElement>("q");
    q.value = input.value;
    q.dispatchEvent(new Event("input"));
    q.focus();
  });
  none.append(el("span", "", "Nothing on this page matches."), everywhere);

  const content = el("div", "page-lists");
  content.append(...secs.map((s) => s.box), none);

  const filterNow = () => {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let total = 0;
    for (const s of secs) {
      let visible = 0;
      for (const l of s.lists) {
        const headings = `${s.name} ${l.heading}`.toLowerCase();
        visible += sync(l, terms, terms.length > 0 && terms.every((t) => headings.includes(t)));
      }
      s.box.hidden = !visible;
      total += visible;
    }
    none.hidden = total > 0;
  };
  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = window.setTimeout(filterNow, 60);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (!input.value) return input.blur();
    input.value = "";
    filterNow();
  });

  const { nav, markActive } = sectionNav(`Sections in ${p.n}`, secs);
  const layout = el("div", "page-layout");
  layout.append(nav, content);

  observer?.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting && !input.value) markActive(e.target.id);
    },
    { rootMargin: "-10% 0px -70% 0px" },
  );
  for (const s of secs) observer.observe(s.box);

  $("view").replaceChildren(head, sib, layout);
  scrollTo(0, 0);

  // a topic opened from search results: unfold it and go there
  const id = location.hash.match(/\?sec=(sec-[\d-]+)/)?.[1];
  const hit = secs.flatMap((s) => s.lists).find((l) => l.box.id === id);
  if (hit) {
    opened.add(hit.key);
    sync(hit, [], false);
    hit.box.scrollIntoView({ block: "start" });
  }
}
