/** Small DOM helpers shared by every module. Imports nothing, so the critical bundle can use it. */

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Modules talk through document events: the shelf, Recent and prefs live in the critical bundle, the rest in core. */
type Topic = "recents" | "pins" | "prefs" | "open-settings";
export const emit = (topic: Topic): boolean => document.dispatchEvent(new CustomEvent(`fh:${topic}`));
export const on = (topic: Topic, fn: () => void): void => document.addEventListener(`fh:${topic}`, fn);

export const applyTheme = (theme: string): void => {
  const forced = theme === "light" || theme === "dark";
  if (forced) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  // the browser's own bar follows a forced theme too
  for (const m of document.querySelectorAll<HTMLMetaElement>("meta[data-scheme]")) {
    const own = m.dataset.scheme!;
    m.media = !forced ? `(prefers-color-scheme:${own})` : own === theme ? "all" : "not all";
  }
};

export const idle = (fn: () => void, timeout = 300): void => {
  if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout });
  else setTimeout(fn, timeout);
};

export const copyText = (text: string): Promise<boolean> =>
  navigator.clipboard.writeText(text).then(() => true, () => false);
