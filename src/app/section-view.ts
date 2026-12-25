/**
 * A page, laid out as FMHY lays it out: every category on the left, every link of this one in the middle,
 * "On this page" on the right. Nothing is folded away. The post reader mounts into the same three columns.
 */
import { NAV, NSFW_KEY, PAGES, POSTS_KEY, POSTS_TITLE } from "../shared/pages";
import type { PageData } from "../shared/types";
import { visiblePages } from "./catalog";
import { $, el } from "./dom";
import { isPick, squash, toTopics } from "./model";
import { icon, lineEl } from "./render";
import { prefs } from "./store";

type Outline = { head: HTMLElement; link: HTMLElement }[];

/** What `#view` holds, so an unrelated re-route never rebuilds it under the reader. */
let built: { id: string; page?: PageData } | undefined;
/** The section the address last pointed at. */
let sec = "";
/** Headings of the screen with their outline entries, for scroll marking. */
let outline: Outline = [];
let current: HTMLElement | undefined;

/** The settings that change what a screen is built from. */
const settingsKey = () => `${prefs.star} ${prefs.newTab} ${prefs.nsfw}`;

/** `to` is a heading's id, or its name as fmhy.net writes it in an anchor ("editing-software"). */
function jump(to: string): void {
  const head = document.getElementById(to) ?? outline.find((o) => squash(o.head.textContent ?? "") === squash(to))?.head;
  head?.scrollIntoView({ block: "start" });
}

/** The next view of this address jumps to its section again, even if it was the last one asked for. */
export const forgetSection = (): void => {
  sec = "";
};

function sidebar(pk: string): HTMLElement {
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
      if (k === pk) a.setAttribute("aria-current", "page");
      a.append(icon(k, 16), names.get(k)!);
      box.append(a);
    }
    nav.append(box);
  }
  return nav;
}

/** "On this page": a column when wide, a dropdown when not. `add` lists one heading in it. */
export function outlineNav() {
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
  toc.hidden = true;

  const heads: Outline = [];
  const add = (head: HTMLElement, href: string, deep: boolean, pick: () => void) => {
    const link = el("a", deep ? "deep" : "", head.textContent ?? "");
    link.href = href;
    link.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // the browser opens it elsewhere
      e.preventDefault();
      links.hidePopover();
      pick();
      jump(head.id);
    });
    links.append(link);
    heads.push({ head, link });
    toc.hidden = false;
  };
  return { toc, heads, add };
}

/** Put one screen into `#view`, at its top. */
export function mount(id: string, pk: string, doc: HTMLElement, nav: ReturnType<typeof outlineNav>, page?: PageData): void {
  const view = $("view");
  // the sidebar stays where it was scrolled to, unless that would leave the current category out of sight
  const kept = view.querySelector(".side")?.scrollTop ?? 0;
  const side = sidebar(pk);
  // outline first in the page: above the lists when narrow; the stylesheet puts it to their right when wide
  const main = el("div", "body");
  main.append(nav.toc, doc);
  const shell = el("div", "shell");
  shell.append(side, main);
  view.replaceChildren(shell);
  built = { id, page };
  outline = nav.heads;
  current = undefined;

  scrollTo(0, 0);
  side.scrollTop = kept;
  const active = side.querySelector<HTMLElement>("[aria-current]");
  if (active && (active.offsetTop < side.scrollTop || active.offsetTop > side.scrollTop + side.clientHeight - 60)) {
    side.scrollTop = active.offsetTop - side.clientHeight / 2;
  }
  spy();
}

export const isMounted = (id: string): boolean => built?.id === id;

/** The headings and their lists, in FMHY's order, and the outline of what was actually put on the page. */
function article(p: PageData) {
  // posts are not links FMHY stars, so "Picks only" leaves them alone
  const picks = prefs.star && p.k !== POSTS_KEY;
  const topics = toTopics([p])
    .map((t) => (picks ? { ...t, rows: t.rows.filter(isPick) } : t))
    .filter((t) => t.rows.length);

  const doc = el("article", "doc");
  const title = el("h1");
  title.append(icon(p.k, 28), p.n);
  doc.append(title);
  if (picks) {
    // say why lines are missing, and where to change it
    const note = el("p", "lede", topics.length ? "Showing FMHY’s picks only. " : "FMHY has no picks on this page. ");
    const change = el("a", "", "Change in Settings");
    change.href = "#settings";
    note.append(change);
    doc.append(note);
  }

  const nav = outlineNav();
  const heading = (tag: "h2" | "h3", id: string, text: string) => {
    const head = el(tag, "", text);
    head.id = id;
    const href = `#${p.k}?sec=${id}`;
    // the address names the section, so it can be kept or shared, without a history entry per jump
    nav.add(head, href, tag === "h3", () => {
      sec = id;
      history.replaceState(history.state, "", href);
    });
    doc.append(head);
  };

  let section = "";
  for (const t of topics) {
    const at = t.id.split("-")[1]!;
    if (at !== section) {
      section = at;
      heading("h2", `sec-${at}`, t.sc);
    }
    if (t.sb) heading("h3", t.id, t.sb);
    const list = el("ul");
    list.append(...t.rows.map((r) => lineEl(r)));
    doc.append(list);
  }
  return { doc, nav };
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
  const id = `page ${p.k} ${settingsKey()}`;
  const asked = location.hash.match(/\?sec=([^&]+)/)?.[1] ?? "";
  if (shown && built?.id === id && built.page === p) {
    if (asked !== sec) {
      if (asked) jump(asked);
      else scrollTo(0, 0); // the category's own link, while deeper in it
    }
    sec = asked;
    return;
  }
  sec = asked;
  const { doc, nav } = article(p);
  mount(id, p.k, doc, nav, p);
  if (asked) {
    jump(asked);
    spy();
  }
}
