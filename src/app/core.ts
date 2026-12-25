/** Loaded after first paint (or on first interaction): routing and wiring for the dataset, search, category views and settings. */
import type { Seed } from "../shared/types";
import { loadSeed, mergePages, readStored } from "./data";
import { bindNsfwTile, ensureNsfw, getIx, getTopicIx, setPages, syncNsfwTile, visiblePages } from "./catalog";
import { setEngineOrder } from "./dock";
import { $, copyText, emit, idle, on } from "./dom";
import { idbKV } from "./kv";
import { bareHost } from "./nav";
import { reorderPins } from "./pins";
import { bindResultKeys, clearSelection, growLimit, hideResults, resetLimit, showResults } from "./results";
import { showView } from "./section-view";
import { renderSettingsPage } from "./settings";
import { sortable } from "./sortable";
import { addRecent, prefs, save } from "./store";
import { showToast } from "./toast";

const q = $<HTMLInputElement>("q");
const clr = $("clr");
const lnk = $("lnk");
const home = $("home");
const view = $("view");
const settingsView = $("settings-view");

let ready = false;
let hasNavigated = false;
let homeY = 0; // where the home screen was scrolled to when it was last left
let shown = ""; // the screen's address, without its section

const screenKey = () => {
  const raw = location.hash.slice(1).split("?")[0] || "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw; // a mangled address is just an unknown one
  }
};

const goBack = () => {
  if (hasNavigated && history.length > 1) history.back();
  else location.hash = "";
};

/** The address picks the screen; a query only lays the search overlay over it. */
function route(): void {
  if (!ready) return;
  const homeWasShown = !home.hidden;
  const settingsWasShown = !settingsView.hidden;
  const viewWasShown = !view.hidden;
  if (homeWasShown) homeY = scrollY;
  const term = q.value.trim();
  document.body.classList.toggle("q", !!term);
  // an open dropdown would float above the search overlay
  document.querySelector<HTMLElement>(":popover-open")?.hidePopover();
  clr.hidden = lnk.hidden = !q.value;
  const key = screenKey();
  const postSlug = key.startsWith("posts/") ? key.slice(6) : "";
  const page = key === "settings" || postSlug ? undefined : visiblePages().find((p) => p.k === key);
  const showVw = !!page || !!postSlug;
  const showSettings = key === "settings";
  const away = showVw || showSettings;

  document.body.classList.toggle("away", away);
  document.body.classList.toggle("paged", showVw);
  // the category's colour
  if (page) document.body.dataset.page = page.k;
  else if (postSlug) document.body.dataset.page = "posts";
  else delete document.body.dataset.page;
  shown = key;
  view.hidden = !showVw;
  settingsView.hidden = !showSettings;
  home.hidden = away;
  // nothing behind the overlay takes focus or clicks
  for (const e of [home, view, settingsView, document.querySelector<HTMLElement>("footer")]) if (e) e.inert = !!term;

  // a toggle inside Settings re-routes; only a fresh arrival rebuilds the page, so focus and scroll survive
  if (showSettings && !settingsWasShown) {
    renderSettingsPage(settingsView);
    scrollTo(0, 0);
  }
  if (!home.hidden && !homeWasShown) scrollTo(0, homeY);
  if (postSlug) void import("./post-view").then((m) => m.showPost(postSlug, viewWasShown, () => screenKey() === key));
  else {
    // tabs and history entries say which screen they are (a post names itself once it has loaded)
    document.title = page ? `${page.n} · Seaxch` : showSettings ? "Settings · Seaxch" : "Seaxch";
    if (page) showView(page, viewWasShown);
  }
  if (term) showResults(term);
  else hideResults();
}

let searchTimer = 0;
const schedule = () => {
  resetLimit();
  clearSelection();
  clearTimeout(searchTimer);
  searchTimer = window.setTimeout(run, 70);
};
const run = () => {
  searchTimer = 0;
  route();
};
/** Run a search that is still waiting on the debounce. */
function flush(): void {
  if (!searchTimer) return;
  clearTimeout(searchTimer);
  run();
}
/** Empty the box and take the overlay away now. */
function close(): void {
  q.value = "";
  resetLimit();
  clearTimeout(searchTimer);
  run();
}

// ---------- events ----------
q.addEventListener("input", schedule);
bindResultKeys(close, flush);
clr.addEventListener("click", () => {
  close();
  q.focus();
});
lnk.addEventListener("click", () => {
  const url = `${location.origin}${location.pathname}?q=${encodeURIComponent(q.value.trim())}`;
  void copyText(url).then((ok) =>
    showToast(ok ? "Copied a link to this search" : "Copying is blocked in this browser"),
  );
});
$("moreb").addEventListener("click", () => {
  growLimit();
  const term = q.value.trim();
  if (term) showResults(term);
});
$("detail").addEventListener("click", () => {
  prefs.detail = !prefs.detail;
  save();
  const term = q.value.trim();
  if (term) showResults(term);
});
// buttons in the overlay must not take the cursor out of the box
$("panel").addEventListener("mousedown", (e) => {
  if ((e.target as HTMLElement).closest("button:not(.dock-chip)")) e.preventDefault();
});
// a click beside the overlay lands on its backdrop, which belongs to the bar
$("bar").addEventListener("click", (e) => {
  if (e.target === e.currentTarget && q.value) close();
});
addEventListener("hashchange", () => {
  hasNavigated = true;
  // from the first change of screen on, a screen that appears fades up (style.css); not on first paint
  if (screenKey() !== shown) document.body.classList.add("moved");
  route();
});

addEventListener("keydown", (e: KeyboardEvent) => {
  const t = e.target as HTMLElement;
  const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t.isContentEditable;
  if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
    e.preventDefault();
    // Settings has no search box: leave it for home, where the box is
    if (!settingsView.hidden) {
      location.hash = "";
      route();
    }
    q.focus();
    q.select();
  } else if (e.key === "Escape" && t !== q && !document.querySelector(":popover-open")) {
    // the box handles its own Escape, and so does an open dropdown
    if (q.value) {
      close();
      q.focus();
    } else if (!typing && (!view.hidden || !settingsView.hidden)) goBack();
  }
});

// Record recents on main link clicks only (extras like Subreddit/Discord are not sites), middle click included
const record = (e: MouseEvent) => {
  if (e.type === "auxclick" && e.button !== 1) return;
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a.n");
  // an in-app address (a post in the list) is not a site
  if (a && !a.getAttribute("href")?.startsWith("#")) addRecent(a.href, a.textContent?.trim() || bareHost(a), bareHost(a));
};
document.addEventListener("click", record);
document.addEventListener("auxclick", record);

on("prefs", async () => {
  if (prefs.nsfw && !(await ensureNsfw())) {
    prefs.nsfw = false;
    save();
    emit("prefs");
    return;
  }
  syncNsfwTile();
  route();
});
// the gear and the brand lead somewhere else, so the query goes: otherwise the overlay stays on top
on("open-settings", () => {
  q.value = "";
  if (location.hash === "#settings") route();
  else location.hash = "#settings";
});
document.querySelector<HTMLElement>(".brand")!.addEventListener("click", (e) => {
  if (q.value && !e.ctrlKey && !e.metaKey && !e.shiftKey) close();
});

// ---------- boot ----------
async function boot(): Promise<void> {
  sortable($("dock-engines"), { item: ".dock-chip", axis: "x", onSort: setEngineOrder });
  // tiles drag only while the shelf is being edited, by mouse or finger; visited sites keep their own order
  sortable($("pins"), {
    item: ".pins.edit .pin-wrap:not(.visited)",
    ignore: ".rm",
    touch: true,
    axis: "x",
    onSort: reorderPins, // the tiles are already in place; rebuilding them would drop the finger's target
  });
  bindNsfwTile();
  let seed: Seed;
  try {
    seed = await loadSeed();
  } catch {
    showToast("Could not load the link data. Check your connection and reload.");
    return;
  }
  const kv = idbKV();
  const stored = await readStored(kv, seed);
  setPages(mergePages(seed, stored.pages));
  await ensureNsfw();
  syncNsfwTile();
  $("sync").textContent = new Date(stored.meta.syncedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  ready = true;
  route();

  idle(() => void (getIx(), getTopicIx()), 2000);
  idle(() => void import("./updater").then((m) => m.maybeUpdate(kv, seed)), 10_000);
}

void boot();
