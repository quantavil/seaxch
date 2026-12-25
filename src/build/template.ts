import { createHash } from "node:crypto";
import { PAGES, NSFW_KEY, NSFW_TITLE, fmtCount } from "../shared/pages";
import { GROUPS } from "../shared/groups";
import { FAVICON_HOST } from "../shared/favicon";
import {
  FAVICON_SVG,
  backSvg,
  checkSvg,
  closeSvg,
  pencilSvg,
  trashSvg,
  markSvg,
  searchSvg,
  gearSvg,
  chipInner,
  groupSvg,
} from "../shared/svg";
import { ENGINES } from "../shared/engines";

export type TemplateInput = {
  css: string;
  mainJs: string;
  counts: Record<string, number>;
  hasNsfw: boolean;
  font: string;
  picks: Record<string, [string, string][]>;
};

const sha256 = (s: string) => "sha256-" + createHash("sha256").update(s).digest("base64");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const SEARCH_ICON = searchSvg(22);
const FAVICON = "data:image/svg+xml," + encodeURIComponent(FAVICON_SVG);

export function renderHtml(t: TemplateInput): string {
  const pageName = Object.fromEntries(PAGES.map((p) => [p.k, p.n]));
  const picks = (k: string) => (t.picks[k] ?? []).map(([n, u]) => `<a href="${esc(u)}" rel="noopener noreferrer">${esc(n)}</a>`).join("");
  const dir = (k: string) => `<li><a class="dir" id="t-${k}" href="#${k}">${esc(pageName[k]!)}</a><div class="pk">${picks(k)}</div></li>`;
  // NSFW is opt-in but never invisible: when the build ships it, its link is always listed ("Off" until one tap turns it on)
  const nsfwRow = `<li><a class="dir off" id="t-${NSFW_KEY}" href="#${NSFW_KEY}">${NSFW_TITLE} <i>Off</i></a></li>`;
  const library = GROUPS.map(
    (g, i) => `<div class="grp" data-i="${i}"><h3>${groupSvg(i, 18)}${esc(g.n)}</h3><ul>${g.pages.map(dir).join("")}${i === GROUPS.length - 1 && t.hasNsfw ? nsfwRow : ""}</ul></div>`,
  ).join("");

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
<meta name="theme-color" content="#0f141b">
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
<header class="top"><div class="lead"><a href="#" class="brand" aria-label="Seaxch home"><span class="mk">${markSvg(18)}</span><span class="brand-text">Seaxch</span></a><button type="button" id="hdr-back" class="back" aria-label="Back to home" title="Back" hidden>${backSvg(18)}</button></div><div class="bar" role="search"><div class="dock-input-inner">${SEARCH_ICON}<input id="q" type="search" placeholder="Search FMHY or the web" aria-label="${searchLabel}" role="combobox" aria-expanded="false" aria-controls="list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" dir="auto"><kbd class="slash" aria-hidden="true">/</kbd><button id="clr" type="button" aria-label="Clear search" hidden>${closeSvg(18)}</button></div><div class="dock-engine-row" id="dock-engines" role="group" aria-label="Search the web instead"><span class="dock-engine-label">Search the web</span>${chips}</div></div><a href="#settings" id="btn-settings" class="icon-btn" aria-label="Settings">${gearSvg(22)}</a></header>
<p class="st" id="st" aria-live="polite" hidden></p>
<ol class="list" id="list" role="listbox" aria-label="Search results" hidden></ol>
<div id="more" hidden><button id="moreb" type="button" class="btn">Show more</button></div>
<section id="home">
<div id="pins-sec" class="shelf" hidden><div class="sh"><h2 id="shelf-title">Your sites</h2><button id="edit" type="button" class="icon-act" aria-label="Edit your sites" title="Edit, remove or drag to reorder" aria-pressed="false"><span class="i-edit">${pencilSvg(16)}</span><span class="i-done">${checkSvg(16)}</span></button></div><div class="pins" id="pins"></div></div>
<div id="recents-sec" class="lately" hidden><div class="sh"><h2>Recent</h2><button id="clr-recents" type="button" class="icon-act" aria-label="Clear recent links" title="Clear recent links">${trashSvg(16)}</button></div><div class="recents-row" id="recents-list"></div></div>
<div class="browse"><nav class="lib" id="cats" aria-label="Library">${library}</nav></div>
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
    background_color: "#0f141b",
    theme_color: "#0f141b",
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
