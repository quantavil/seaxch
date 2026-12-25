/** Opening links the way the reader asked: a new tab or the current one. */
import { el } from "./dom";
import { prefs } from "./store";

/** A link that honours "Open links in new tab". */
export function anchor(url: string, cls = "", text?: string): HTMLAnchorElement {
  const a = el("a", cls, text);
  a.href = url;
  if (!url.startsWith("#")) {
    a.rel = "noopener noreferrer";
    if (prefs.newTab) a.target = "_blank";
  }
  return a;
}

/** Programmatic open (Enter, web chips); `tab` forces a new tab (Ctrl/Cmd+Enter). */
export function openUrl(url: string, tab = false): void {
  if (prefs.newTab || tab) window.open(url, "_blank", "noopener,noreferrer");
  else location.assign(url);
}

/** Host without `www.`, for recents and labels. */
export const bareHost = (a: HTMLAnchorElement): string => a.hostname.replace(/^www\./, "");
