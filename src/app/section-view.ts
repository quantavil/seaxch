/**
 * A page, laid out as FMHY lays it out: every category on the left, every link of this one in the middle,
 * "On this page" on the right. Nothing is folded away.
 */
import { fmtCount as fmt, NAV, NSFW_KEY, PAGES, POSTS_KEY, POSTS_TITLE } from "../shared/pages";
import type { PageData } from "../shared/types";
import { visiblePages } from "./catalog";
import { $, el } from "./dom";
import { isPick, toTopics } from "./model";
import { emoji, lineEl } from "./render";
import { prefs } from "./store";

/** What the view on screen was built from, and the section its address last pointed at. */
let built: { page: PageData; key: string } | undefined;
let sec = "";
/** Headings of the page on screen with their outline entries, for scroll marking. */
let outline: { head: HTMLElement; link: HTMLElement }[] = [];
let current: HTMLElement | undefined;

const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: "start" });

export function sidebar(p: PageData): HTMLElement {
  const nav = el("nav", "side");
  nav.setAttribute("aria-label", "Categories");
  const names = new Map(PAGES.map((x) => [x.k, x.n]));
  const hasPosts = visiblePages().some((x) => x.k === POSTS_KEY);
  if (hasPosts) names.set(POSTS_KEY, POSTS_TITLE);
  // the adult page has a place here only once it is switched on
  const adult = visiblePages().find((x) => x.nsfw);
  if (adult) names.set(NSFW_KEY, adult.n);
  for (const g of NAV) {
    const box = el("div", "grp");
    box.append(el("h2", "", g.n));
    const list = g.n === "More" ? [...g.pages, ...(hasPosts ? [POSTS_KEY] : []), ...(adult ? [NSFW_KEY] : [])] : g.pages;
    for (const k of list) {
      const a = el("a");
      a.href = `#${k}`;
      if (k === p.k) a.setAttribute("aria-current", "page");
      a.append(emoji(k, 17), names.get(k)!);
      box.append(a);
    }
    nav.append(box);
  }
  return nav;
}

/** The headings and their lists, in FMHY's order, and the outline of what was actually put on the page. */
function article(p: PageData): { doc: HTMLElement; toc: HTMLElement } {
  const topics = toTopics([p])
    .map((t) => (prefs.star ? { ...t, rows: t.rows.filter(isPick) } : t))
    .filter((t) => t.rows.length);

  const doc = el("article", "doc");
  const title = el("h1");
  title.append(emoji(p.k, 30), p.n);

  const toc = el("nav", "toc");
  toc.setAttribute("aria-label", "On this page");
  const toggle = el("button", "toc-t", "On this page");
  toggle.type = "button";
  toggle.setAttribute("popovertarget", "toc");
  const links = el("div", "toc-l");
  links.id = "toc";
  links.popover = "auto";
  links.addEventListener("toggle", () => current?.scrollIntoView({ block: "nearest" }));
  toc.append(el("h2", "toc-h", "On this page"), toggle, links);

  outline = [];
  const heading = (tag: "h2" | "h3", id: string, text: string) => {
    const head = el(tag, "", text);
    head.id = id;
    const link = el("a", tag === "h3" ? "deep" : "", text);
    link.href = `#${p.k}?sec=${id}`;
    link.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // the browser opens it elsewhere
      e.preventDefault();
      links.hidePopover();
      // the address names the section, so it can be kept or shared, without a history entry per jump
      sec = id;
      history.replaceState(history.state, "", link.href);
      jump(id);
    });
    links.append(link);
    outline.push({ head, link });
    return head;
  };

  let count = 0;
  let sections = 0;
  let section = "";
  const body: HTMLElement[] = [];
  for (const t of topics) {
    const at = t.id.split("-")[1]!;
    if (at !== section) {
      section = at;
      sections++;
      body.push(heading("h2", `sec-${at}`, t.sc));
    }
    if (t.sb) body.push(heading("h3", t.id, t.sb));
    const list = el("ul");
    list.append(...t.rows.map((r) => lineEl(r)));
    count += t.rows.length;
    body.push(list);
  }
  toc.hidden = !outline.length;
  doc.append(title, el("p", "lede", `${fmt(count)} links in ${sections} ${sections === 1 ? "section" : "sections"}`), ...body);
  return { doc, toc };
}

/** Mark the outline entry of the heading last scrolled past. */
function spy(): void {
  const narrow = matchMedia("(max-width:1099px)").matches;
  const headH = document.querySelector<HTMLElement>(".top")?.getBoundingClientRect().height ?? 64;
  const subH = narrow ? (document.querySelector<HTMLElement>(".toc")?.getBoundingClientRect().height ?? 48) : 0;
  const threshold = headH + subH + 16;
  let now = outline[0];
  for (const o of outline) {
    // headings stop just under the header (and the outline button, where it sits on top)
    if (o.head.getBoundingClientRect().top > threshold) break;
    now = o;
  }
  if (!now || now.link === current) return;
  current?.removeAttribute("aria-current");
  current = now.link;
  current.setAttribute("aria-current", "location");
  // keep it in sight inside the outline, never by scrolling the page
  const box = narrow ? document.getElementById("toc") : current.closest<HTMLElement>(".toc");
  if (box && (!narrow || box.matches(":popover-open"))) {
    const br = box.getBoundingClientRect();
    const cr = current.getBoundingClientRect();
    if (cr.top < br.top || cr.bottom > br.bottom - 40) box.scrollTop += cr.top - br.top - box.clientHeight / 2;
  }
}
addEventListener("scroll", () => !$("view").hidden && spy(), { passive: true });
// an open dropdown would be stranded when the window widens and the list becomes a column
matchMedia("(min-width:1100px)").addEventListener("change", () => document.getElementById("toc")?.hidePopover());

/** `shown`: the view is already on screen, so an unrelated re-route must not rebuild it under the reader. */
export function showView(p: PageData, shown: boolean): void {
  const key = `${prefs.star} ${prefs.newTab} ${prefs.nsfw}`;
  const asked = location.hash.match(/\?sec=(sec-[\d-]+)/)?.[1] ?? "";
  if (shown && built?.page === p && built.key === key) {
    if (asked && asked !== sec) jump(asked);
    sec = asked;
    return;
  }
  built = { page: p, key };
  sec = asked;

  const side = sidebar(p);
  const { doc, toc } = article(p);
  // outline first in the page: above the lists when narrow; the stylesheet puts it to their right when wide
  const main = el("div", "body");
  main.append(toc, doc);
  const shell = el("div", "shell");
  shell.append(side, main);
  $("view").replaceChildren(shell);

  scrollTo(0, 0);
  const active = side.querySelector<HTMLElement>("[aria-current]");
  if (active && active.offsetTop > side.clientHeight - 60) side.scrollTop = active.offsetTop - side.clientHeight / 2;
  if (asked) jump(asked);
  current = undefined;
  spy();
}
