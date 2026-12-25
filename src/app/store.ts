/** Synchronous per-browser preferences. One localStorage key, always wrapped: storage can be blocked or full. */
import { DEFAULT_ENGINES, LEGACY_ENGINE_ORDER, engineOf } from "../shared/engines";
import { canon } from "../shared/links";
import { emit } from "./dom";

export type Pin = [url: string, name: string];
type Recent = [url: string, name: string, host: string, count?: number];
export type Theme = "system" | "light" | "dark";

export type Prefs = {
  pins: Pin[];
  /** the shelf has been changed at least once, so it no longer falls back to the starter set */
  own: boolean;
  nsfw: boolean;
  star: boolean;
  newTab: boolean;
  icons: boolean;
  /** search result cards show their links, not only their headings */
  detail: boolean;
  theme: Theme;
  recents: Recent[];
  /** every engine, in the reader's order: the first enabled one is what Enter searches */
  engines: string[];
  disabledEngines: string[];
  /** engine key whose suggestions show while typing, "" for none (typed text goes to that engine) */
  suggest: string;
};

const KEY = "fh1";

const isKnown = (x: unknown): x is string => typeof x === "string" && !!engineOf(x);
const isPair = (x: unknown): x is [string, string] => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string";
const isRecent = (x: unknown): x is Recent => Array.isArray(x) && typeof x[0] === "string" && /^https?:\/\//i.test(x[0]) && typeof x[1] === "string" && typeof x[2] === "string";
const toPin = (x: [string, string]): Pin => [x[0], x[1]];
const toRecent = (x: Recent): Recent => [x[0], x[1], x[2], typeof x[3] === "number" && x[3] > 0 ? Math.floor(x[3]) : 1];

/** Pins from untrusted JSON (storage or an imported file): only well-formed [url, name] entries survive. */
export const parsePins = (x: unknown): Pin[] => (Array.isArray(x) ? x.filter((p) => isPair(p) && /^https?:\/\//i.test(p[0])).map(toPin) : []);
const sameOrder = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((k, i) => k === b[i]);

/** Defaults overlaid with whatever the stored JSON holds that still makes sense. */
export function parsePrefs(raw: string | null): Prefs {
  const p: Prefs = {
    pins: [],
    own: false,
    nsfw: false,
    star: false,
    newTab: false,
    icons: true,
    detail: true,
    theme: "system",
    recents: [],
    engines: [...DEFAULT_ENGINES],
    disabledEngines: [],
    suggest: "",
  };
  try {
    const o = JSON.parse(raw || "{}");
    p.pins = parsePins(o.pins);
    p.own = o.own === 1 || p.pins.length > 0;
    p.nsfw = o.nsfw === 1;
    p.star = o.star === 1;
    // before `ev` 2 every save carried the old "new tab" default, which is wrong for a home page: not a choice
    if (o.ev === 2) p.newTab = o.newTab !== 0;
    if (o.icons !== undefined) p.icons = o.icons !== 0;
    if (o.detail !== undefined) p.detail = o.detail !== 0;
    if (o.theme === "light" || o.theme === "dark" || o.theme === "system") p.theme = o.theme;
    if (Array.isArray(o.recents)) p.recents = o.recents.filter(isRecent).map(toRecent).slice(0, 16);
    if (Array.isArray(o.engines)) {
      // drop keys that no longer exist (removed engines) and repeats, then append engines added since
      const kept: string[] = [...new Set<string>(o.engines.filter(isKnown))];
      // a first-release order (Yandex first) that was never re-saved since is not a choice: it moves to the current default once (`ev` marks orders written since)
      if (kept.length && !(!o.ev && sameOrder(kept, LEGACY_ENGINE_ORDER))) p.engines = [...kept, ...DEFAULT_ENGINES.filter((k) => !kept.includes(k))];
    }
    if (Array.isArray(o.disabledEngines)) p.disabledEngines = o.disabledEngines.filter(isKnown);
    if (engineOf(o.suggest)?.sg) p.suggest = o.suggest;
  } catch {
    /* first run, blocked storage, or corrupt value: start empty */
  }
  return p;
}

function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const prefs: Prefs = parsePrefs(stored());

export function save(): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        pins: prefs.pins,
        own: prefs.own ? 1 : 0,
        nsfw: prefs.nsfw ? 1 : 0,
        star: prefs.star ? 1 : 0,
        newTab: prefs.newTab ? 1 : 0,
        icons: prefs.icons ? 1 : 0,
        detail: prefs.detail ? 1 : 0,
        theme: prefs.theme,
        recents: prefs.recents,
        engines: prefs.engines,
        ev: 2,
        disabledEngines: prefs.disabledEngines,
        suggest: prefs.suggest,
      }),
    );
  } catch {
    /* ignore */
  }
}

// another tab saved: adopt its state, or this tab's next save would overwrite it with stale pins, Recent and prefs
addEventListener("storage", (e: StorageEvent) => {
  if (e.key !== KEY) return;
  Object.assign(prefs, parsePrefs(e.newValue));
  emit("pins");
  emit("recents");
  emit("prefs");
});

/** Recent holds sites only (never an in-app `#` address), one entry per site however its address is written. */
export function addRecent(url: string, name: string, host: string): void {
  if (!/^https?:\/\//i.test(url) || !name) return;
  const k = canon(url);
  const i = prefs.recents.findIndex((r) => canon(r[0]) === k);
  const count = i >= 0 ? (prefs.recents[i]![3] ?? 1) + 1 : 1;
  if (i >= 0) prefs.recents.splice(i, 1);
  prefs.recents.unshift([url, name, host, count]);
  if (prefs.recents.length > 16) prefs.recents.pop();
  saveRecents();
}

function saveRecents(): void {
  save();
  emit("recents");
}

/** Forget one site. Returns how to put it back where it was, visit count and all. */
export function removeRecent(url: string): (() => void) | undefined {
  const i = prefs.recents.findIndex((r) => r[0] === url);
  if (i < 0) return undefined;
  const [removed] = prefs.recents.splice(i, 1);
  saveRecents();
  return () => {
    prefs.recents.splice(i, 0, removed!);
    saveRecents();
  };
}

/** Forget them all. Returns how to bring them back (behind anything opened since). */
export function clearRecents(): () => void {
  const before = prefs.recents;
  prefs.recents = [];
  saveRecents();
  return () => {
    const have = new Set(prefs.recents.map((r) => canon(r[0])));
    prefs.recents = [...prefs.recents, ...before.filter((r) => !have.has(canon(r[0])))].slice(0, 16);
    saveRecents();
  };
}
