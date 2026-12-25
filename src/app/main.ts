/*
 * Critical path (target <= 6 KB gzip): preferences, pins, wiring. Everything heavy (dataset, uFuzzy, search UI,
 * category views, updater) lives in ./core and is loaded after first paint or on first interaction.
 * Never import svg.ts from here: it would pull every icon into this bundle.
 */
import { engineOf, engineUrl } from "../shared/engines";
import { syncDock } from "./dock";
import { $, applyTheme, emit, idle, on } from "./dom";
import { bareHost, openUrl } from "./nav";
import { isPinned, removePin, renderPins, shelf } from "./pins";
import { addRecent, clearRecents, prefs, removeRecent } from "./store";
import { showToast } from "./toast";

const q = $<HTMLInputElement>("q");
const pins = $("pins");

const applyPrefs = () => {
  applyTheme(prefs.theme);
  syncDock();
};
applyPrefs();
// also when another tab saved
on("prefs", applyPrefs);

const visitedSites = () =>
  prefs.recents
    .filter((r) => !isPinned(r[0]))
    .sort((a, b) => (b[3] ?? 1) - (a[3] ?? 1))
    .slice(0, 8)
    .map(([u, n, h]) => ({ u, n, h }));

const renderHome = () => {
  const visited = visitedSites();
  renderPins(pins, visited);
  $("clr-recents").hidden = !visited.length;
};
renderHome();
on("recents", renderHome);
on("pins", renderHome);
$("clr-recents").addEventListener("click", () => showToast("Recent sites cleared", clearRecents()));

pins.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const rm = t.closest<HTMLElement>(".rm");
  if (rm) {
    e.preventDefault();
    const u = rm.dataset.u!;
    if (rm.dataset.visited === "1") {
      const name = prefs.recents.find((r) => r[0] === u)?.[1];
      const undo = removeRecent(u);
      if (undo) showToast(`Dismissed ${name || "link"}`, undo);
      return;
    }
    const name = shelf().find((x) => x[0] === u)?.[1];
    const undo = removePin(u);
    if (!undo) return;
    emit("pins");
    showToast(`Removed ${name || "link"}`, () => {
      undo();
      emit("pins");
    });
    return;
  }
  if (t.closest(".add")) {
    void import("./bookmark").then((m) => m.openBookmarkDialog(() => emit("pins")));
    return;
  }
  if (pins.classList.contains("edit")) e.preventDefault();
});

// a shelf tile opened by click or middle click counts as a visit
const visit = (e: Event) => {
  const t = e.target as HTMLElement;
  const a = t.closest<HTMLAnchorElement>("a.pin");
  // auxclick also fires for the right button, and opening the menu is not a visit
  if (e.type === "auxclick" && (e as MouseEvent).button !== 1) return;
  if (!a || t.closest(".rm") || (e.type === "click" && pins.classList.contains("edit"))) return;
  addRecent(a.href, a.querySelector(".lb")?.textContent || "", bareHost(a));
};
pins.addEventListener("click", visit);
pins.addEventListener("auxclick", visit);

const edit = $("edit");
edit.addEventListener("click", () => {
  const editing = pins.classList.toggle("edit");
  edit.setAttribute("aria-pressed", String(editing));
});
// Escape ends shelf editing (a typed query and an open dialog have their own Escape)
addEventListener("keydown", (e: KeyboardEvent) => {
  if (e.key !== "Escape" || q.value || !pins.classList.contains("edit")) return;
  if (!document.body.classList.contains("away") && !document.querySelector("dialog[open]")) edit.click();
});

let core: Promise<unknown> | undefined;
const loadCore = () => (core ??= import("./core"));
q.addEventListener("focus", loadCore, { once: true });
q.addEventListener("input", loadCore, { once: true });
q.addEventListener("input", () => document.body.classList.toggle("q", !!q.value.trim()));
addEventListener("hashchange", loadCore);
if (location.hash.length > 1) loadCore();

// Alt+1..9 opens that shelf tile (the search box owns bare digits)
addEventListener("keydown", (e: KeyboardEvent) => {
  const m = e.altKey && !e.ctrlKey && !e.metaKey && /^Digit([1-9])$/.exec(e.code);
  const a = m && pins.querySelectorAll<HTMLAnchorElement>("a.pin")[+m[1]! - 1];
  if (!a) return;
  e.preventDefault();
  a.click();
});

$("btn-settings").addEventListener("click", (e) => {
  // a modified click opens Settings elsewhere and leaves this tab alone
  if (!e.ctrlKey && !e.metaKey && !e.shiftKey) void loadCore().then(() => emit("open-settings"));
});

// `?q=` lets the browser use this page as its search engine
const asked = new URLSearchParams(location.search).get("q");
if (asked) {
  q.value = asked;
  history.replaceState(null, "", location.pathname + location.hash);
  document.body.classList.add("q");
  void loadCore().then(() => q.dispatchEvent(new Event("input")));
}

// Focus search only where keyboard is primary input, and only on home: on a page the arrows and space scroll it
if (location.hash.length < 2 && matchMedia("(hover: hover) and (pointer: fine)").matches) q.focus({ preventScroll: true });

// Web chips (the dock re-renders them when engines are reordered or switched off, so delegate)
$("dock-engines").addEventListener("click", (e) => {
  const chip = (e.target as HTMLElement).closest<HTMLElement>(".dock-chip");
  const engine = chip && engineOf(chip.dataset.engine!);
  if (engine) openUrl(engineUrl(engine, q.value.trim()));
});

addEventListener("load", () => {
  idle(() => void loadCore());
  if ("serviceWorker" in navigator) {
    const sw = navigator.serviceWorker;
    // a new build takes over the cache-first worker: reload once so this visit shows it, not the next one
    // never under someone's fingers: a reload would throw away what they are typing
    if (sw.controller) sw.addEventListener("controllerchange", () => q.value || document.querySelector("dialog[open]") || location.reload(), { once: true });
    sw.register(__SW__).catch((e) => console.warn("service worker registration failed", e));
  }
});
