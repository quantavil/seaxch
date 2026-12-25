import { createHash } from "node:crypto";
import { PAGES, NAV, NSFW_KEY, NSFW_TITLE, fmtCount } from "../shared/pages";
import { FAVICON_HOST } from "../shared/favicon";
import { FAVICON_SVG, checkSvg, closeSvg, pencilSvg, trashSvg, markSvg, searchSvg, gearSvg, chipInner } from "../shared/svg";
import { ENGINES } from "../shared/engines";

export type TemplateInput = {
  css: string;
  mainJs: string;
  counts: Record<string, number>;
  hasNsfw: boolean;
  font: string;
  emoji: string;
  /** home grid, in order: a page and the names of its first sections */
  grid: { k: string; subs: string[] }[];
};

const sha256 = (s: string) => "sha256-" + createHash("sha256").update(s).digest("base64");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const SEARCH_ICON = searchSvg(18);
const linkIcon = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>`;
const FAVICON = "data:image/svg+xml," + encodeURIComponent(FAVICON_SVG);

export function renderHtml(t: TemplateInput): string {
  const pageName = Object.fromEntries(PAGES.map((p) => [p.k, p.n]));
  const icon = (id: string) => `<img class="em" src="${t.emoji}#${id}" width="28" height="28" alt="">`;
  const card = (k: string, name: string, subs: string, extra = "") =>
    `<a class="cat${extra}" id="t-${k}" data-page="${k}" href="#${k}">${icon(k)}<b>${esc(name)}</b><span>${subs}</span></a>`;
  // NSFW is opt-in but never invisible: when the build ships it, its card is always listed ("Off" until one tap turns it on)
  const nsfw = t.hasNsfw ? card(NSFW_KEY, NSFW_TITLE, "<i>Off</i>", " off") : "";
  const grid = t.grid.map((g) => card(g.k, pageName[g.k]!, esc(g.subs.join(", ")))).join("") + nsfw;
  if (t.grid.length !== NAV.flatMap((g) => g.pages).length) throw new Error("home grid does not list every page");
  const totalLinks = Object.values(t.counts).reduce((a, b) => a + b, 0);
  const searchLabel = `Search your sites, ${fmtCount(totalLinks)} FMHY links, or the web`;

  const chips = ENGINES.map(
    (e) => `<button type="button" class="dock-chip" data-engine="${e.k}" data-key="${e.k}" aria-label="Search ${esc(e.n)}">${chipInner(e, 14)}</button>`,
  ).join("");
  // Opt-in search suggestions load as a <script> (JSONP) from the engines that allow it, so their hosts are listed here
  const suggestHosts = ENGINES.flatMap((e) => (e.sg ? [new URL(e.sg).origin] : []));

  const csp = [
    "default-src 'none'",
    `script-src 'self' ${suggestHosts.join(" ")}`,
    `style-src '${sha256(t.css)}'`,
    `img-src 'self' data: ${FAVICON_HOST}`,
    "connect-src 'self' https://raw.githubusercontent.com",
    "manifest-src 'self'",
    "font-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)" data-scheme="light">
<meta name="theme-color" content="#1a1a1a" media="(prefers-color-scheme:dark)" data-scheme="dark">
<title>Seaxch</title>
<link rel="icon" href="${FAVICON}">
<link rel="apple-touch-icon" href="icon-192.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Seaxch">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="manifest.webmanifest">
<link rel="preload" as="font" type="font/woff2" href="${t.font}" crossorigin>
<link rel="modulepreload" href="${t.mainJs}">
<style>${t.css}</style></head><body><main>
<header class="top"><a href="#" class="brand" aria-label="Seaxch home" title="Home"><span class="mk">${markSvg(16)}</span><span class="brand-text">Seaxch</span></a><div class="bar" id="bar" role="search"><div class="panel" id="panel">
<div class="field">${SEARCH_ICON}<input id="q" type="search" placeholder="Search ${fmtCount(totalLinks)} links or the web" aria-label="${searchLabel}" role="combobox" aria-expanded="false" aria-controls="list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" dir="auto"><kbd class="slash" aria-hidden="true">/</kbd><button id="lnk" type="button" aria-label="Copy a link to this search" title="Copy a link to this search" hidden>${linkIcon}</button><button id="clr" type="button" aria-label="Clear search" hidden>${closeSvg(18)}</button></div>
<div class="dock-engine-row" id="dock-engines" role="group" aria-label="Search the web instead"><span class="dock-engine-label">Search the web</span>${chips}</div>
<div class="meta"><p id="count"></p><button id="detail" type="button" class="btn" aria-pressed="true">Detailed view</button></div>
<div class="fchips" id="fchips" role="group" aria-label="Filter results by category"></div>
<div class="results" id="results"><p id="empty" hidden></p><div id="list" role="listbox" aria-label="Search results" hidden></div><div id="more" hidden><button id="moreb" type="button" class="btn">Show more</button></div></div>
<div class="keys"><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>←</kbd><kbd>→</kbd> to cycle matches</span><span><kbd>esc</kbd> to close</span><p id="st" aria-live="polite"></p></div>
</div></div><a href="#settings" id="btn-settings" class="icon-btn" aria-label="Settings">${gearSvg(20)}</a></header>
<section id="home">
<div id="pins-sec" class="shelf" hidden><div class="sh"><h2>Your sites</h2><button id="edit" type="button" class="icon-act" aria-label="Edit your sites" title="Edit, remove or drag to reorder" aria-pressed="false"><span class="i-edit">${pencilSvg(16)}</span><span class="i-done">${checkSvg(16)}</span></button></div><div class="pins" id="pins"></div></div>
<div id="recents-sec" class="recent" hidden><h2>Recent</h2><div class="recent-links" id="recents-list"></div><button id="clr-recents" type="button" class="icon-act" aria-label="Clear recent links" title="Clear recent links">${trashSvg(14)}</button></div>
<nav class="cats" id="cats" aria-label="Library">${grid}</nav>
</section>
<section id="view" hidden></section>
<section id="settings-view" class="settings-view" hidden></section>
<footer><div>Curated by <a href="https://fmhy.net" rel="noopener noreferrer">FMHY</a> · Synced <span id="sync">at build time</span></div></footer>
<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
</main><script type="module" src="${t.mainJs}"></script></body></html>`;
}

export function manifest() {
  return {
    id: "./",
    name: "Seaxch",
    short_name: "Seaxch",
    description: "Start page with search over the FMHY link directory",
    start_url: "./",
    scope: "./",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    lang: "en",
    categories: ["utilities", "productivity"],
    shortcuts: [{ name: "Settings", short_name: "Settings", url: "./#settings" }],
    background_color: "#1a1a1a",
    theme_color: "#1a1a1a",
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
