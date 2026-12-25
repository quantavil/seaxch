import { STARTER } from "../shared/starter";
import { canon } from "../shared/links";
import { el } from "./dom";
import { anchor } from "./nav";
import { plate } from "./plate";
import { prefs, save, type Pin } from "./store";

const starter = (): Pin[] => STARTER.map((s) => [s.u, s.n]);

/** What the home screen shows: your sites, or the starter set until you first change it. */
export const shelf = (): Pin[] => (prefs.own || prefs.pins.length ? prefs.pins : starter());

/**
 * The first change makes the starter set yours. Without this, pinning one site would make the other
 * ten disappear.
 */
function claim(): void {
  if (prefs.own) return;
  if (!prefs.pins.length) prefs.pins = starter();
  prefs.own = true;
}

const find = (list: Pin[], url: string) => {
  const k = canon(url);
  return list.findIndex((p) => canon(p[0]) === k);
};
export const isPinned = (url: string) => find(shelf(), url) >= 0;

export function togglePin(url: string, name: string): boolean {
  claim();
  const i = find(prefs.pins, url);
  if (i >= 0) prefs.pins.splice(i, 1);
  else prefs.pins.push([url, name]);
  save();
  return i < 0;
}

/** Take a site off the shelf. Returns how to put it back in the same place. */
export function removePin(url: string): (() => void) | undefined {
  claim();
  const i = find(prefs.pins, url);
  if (i < 0) return undefined;
  const [removed] = prefs.pins.splice(i, 1);
  save();
  return () => {
    prefs.pins.splice(i, 0, removed!);
    save();
  };
}

/** Adds a hand-typed bookmark. Returns false when it is not an http(s) URL or is already on the shelf. */
export function addPin(raw: string, name: string): boolean {
  const t = raw.trim();
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : "https://" + t);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || isPinned(u.href)) return false;
  claim();
  prefs.pins.push([u.href, name.trim() || u.hostname.replace(/^www\./, "")]);
  save();
  return true;
}

/** Put the shelf in the order the tiles were dragged into. */
export function reorderPins(urls: string[]): void {
  claim();
  const idx = new Map(urls.map((u, i) => [u, i]));
  prefs.pins.sort((a, b) => (idx.get(a[0]) ?? Infinity) - (idx.get(b[0]) ?? Infinity));
  save();
}

function tile(url: string, name: string, visited = false, host = ""): HTMLElement {
  const wrap = el("div", visited ? "pin-wrap visited" : "pin-wrap");
  if (!visited) wrap.dataset.key = url;
  const a = anchor(url, "pin");
  if (host) a.title = host;
  a.draggable = false; // reordering is the app's own drag, not the browser's link drag
  a.append(plate(url, name), el("span", "lb", name));
  const rm = el("button", "rm", "\u00d7");
  rm.type = "button";
  rm.dataset.u = url;
  if (visited) rm.dataset.visited = "1";
  rm.setAttribute("aria-label", (visited ? "Dismiss " : "Remove ") + name);
  wrap.append(a, rm);
  return wrap;
}

/** The dashed "Add" tile. The plus is drawn in CSS: importing svg.ts here would drag every icon into the critical bundle. */
function addTile(): HTMLButtonElement {
  const b = el("button", "pin add");
  b.type = "button";
  b.append(el("span", "plate"), el("span", "lb", "Add"));
  return b;
}

/**
 * Single unified shelf: pinned bookmarks first (user's exact order), most-visited sites next (never
 * jumping under your thumb while unvisited), then the dashed Add tile always last.
 */
export function renderPins(box: HTMLElement, visited: readonly { u: string; n: string; h: string }[] = []): void {
  box.textContent = "";
  const sec = document.getElementById("pins-sec");
  const edit = document.getElementById("edit");
  const list = shelf();
  if (sec) sec.hidden = false;
  const hasAny = list.length > 0 || visited.length > 0;
  if (edit) edit.hidden = !hasAny;
  if (!hasAny) {
    box.classList.remove("edit");
    edit?.setAttribute("aria-pressed", "false");
  }
  list.forEach((p) => box.append(tile(p[0], p[1])));
  visited.forEach((v) => box.append(tile(v.u, v.n, true, v.h)));
  box.append(addTile());
}
