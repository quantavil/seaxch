/**
 * Single source of truth for all static SVG art: UI chrome, brand mark, search engines, extra-link logos,
 * category icons, and line markers. Pure strings, zero emoji, safe in Node (build) and browser.
 * Never import from main.ts (keeps critical JS under budget).
 */
import type { Engine } from "./engines";

const stroke = (size: number, inner: string, w = 2): string =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

const fill = (size: number, d: string, extra = ""): string =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path${extra} d="${d}"/></svg>`;

// ---------------------------------------------------------------- UI chrome
export const searchSvg = (size: number): string =>
  stroke(size, '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');

export const gearSvg = (size: number): string =>
  stroke(size, '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>');

export const pencilSvg = (size: number): string =>
  stroke(size, '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>');

export const checkSvg = (size: number): string => stroke(size, '<path d="m5 12 5 5L20 7"/>');

export const trashSvg = (size: number): string =>
  stroke(size, '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>');

export const closeSvg = (size: number): string => stroke(size, '<path d="M6 6l12 12M18 6 6 18"/>');

export const linkSvg = (size: number): string =>
  stroke(size, '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>');

export const dragHandleSvg = (size: number): string =>
  stroke(size, '<circle cx="9" cy="5" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="9" cy="19" r="1.2"/><circle cx="15" cy="5" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="15" cy="19" r="1.2"/>');

// ---------------------------------------------------------------- Brand mark
// Squircle lens (echoes the icon plates) with a dot in focus. build/icons.ts mirrors this geometry for PNGs.
const LENS = (color: string) =>
  `<rect x="3.1" y="3.1" width="12.6" height="12.6" rx="4.6" fill="none" stroke="${color}" stroke-width="2.6"/><path d="M15.6 15.6 20.7 20.7" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/><circle cx="9.4" cy="9.4" r="1.9" fill="${color}"/>`;

export const markSvg = (size: number): string =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${LENS("currentColor")}</svg>`;

export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#78B3E2"/><g transform="translate(3.2 3.2) scale(1)">${LENS("#101820")}</g></svg>`;

// ---------------------------------------------------------------- Engines & extra-link brands
const yandexSvg = (size: number): string =>
  fill(size, "M15.5 2H8.2c-3.1 0-5.2 2-5.2 5.2 0 2.7 1.6 4.6 4.1 5.1L3 22h3.6l3.8-9h2.3v9h2.8V2zm-2.8 8.4h-4.3c-1.5 0-2.6-.9-2.6-2.5 0-1.6 1.1-2.5 2.6-2.5h4.3v5z");

const googleSvg = (size: number): string =>
  fill(size, "M21.35 11.1h-9.17v2.98h5.27c-.24 1.4-1.07 2.6-2.25 3.38v2.78h3.63c2.12-1.96 3.35-4.85 3.35-8.26 0-.6-.05-1.18-.16-1.74l-.67.86zM12.18 21c2.72 0 5-.9 6.67-2.45l-3.26-2.54c-.9.6-2.06.97-3.41.97-2.62 0-4.85-1.77-5.64-4.15H3.19v2.62C4.84 18.73 8.24 21 12.18 21zm-5.64-9c0-.64.11-1.26.31-1.85V7.53H3.19A9.97 9.97 0 0 0 2 12c0 1.61.39 3.14 1.19 4.47l3.66-2.85c-.2-.59-.31-1.21-.31-1.85zm5.64-6.38c1.48 0 2.81.51 3.86 1.51l2.9-2.9C17.18 2.55 14.89 1.62 12.18 1.62 8.24 1.62 4.84 3.89 3.19 7.15l3.66 2.84c.79-2.38 3.02-4.15 5.64-4.15z");

const googleAiSvg = (size: number): string =>
  fill(size, "m19 9 1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zm7.5 5.5-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z");

const duckDuckGoSvg = (size: number): string =>
  fill(size, "M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 .922C6.434 1.922 1.922 6.434 1.922 12c0 4.437 2.867 8.205 6.85 9.55-.237-.82-.776-2.753-1.6-6.052-1.184-4.741-2.064-8.606 2.379-9.813.047-.011.064-.064.03-.093-.514-.467-1.382-.548-2.233-.38a.06.06 0 0 1-.07-.058c0-.011 0-.023.011-.035.205-.286.572-.507.822-.64a1.843 1.843 0 0 0-.607-.335c-.059-.022-.059-.12-.006-.144.006-.006.012-.012.024-.012 1.749-.233 3.586.292 4.49 1.448.011.011.023.017.035.023 2.968.635 3.509 4.837 3.328 5.998a9.607 9.607 0 0 0 2.346-.576c.746-.286 1.008-.222 1.101-.053.1.193-.018.513-.28.81-.496.567-1.393 1.01-2.974 1.137-.546.044-1.029.024-1.445.006-.789-.035-1.339-.059-1.633.39-.192.298-.041.998 1.487 1.22 1.09.157 2.078.047 2.798-.034.643-.07 1.073-.118 1.172.069.21.402-.996 1.207-3.066 1.224-.158 0-.315-.006-.467-.011-1.283-.065-2.227-.414-2.816-.735a.094.094 0 0 1-.035-.017c-.105-.059-.31.045-.188.267.07.134.444.478 1.004.776-.058.466.087 1.184.338 2l.088-.016c.041-.009.087-.019.134-.025.507-.082.775.012.926.175.717-.536 1.913-1.294 2.03-1.154.583.694.66 2.332.53 2.99-.004.012-.017.024-.04.035-.274.117-1.783-.296-1.783-.511-.059-1.075-.26-1.173-.493-1.225h-.156c.006.006.012.018.018.03l.052.12c.093.257.24 1.063.13 1.26-.112.199-.835.297-1.284.303-.443.006-.543-.158-.637-.408-.07-.204-.103-.675-.103-.95a.857.857 0 0 1 .012-.216c-.134.058-.333.193-.397.281-.017.262-.017.682.123 1.149.07.221-1.518 1.164-1.74.99-.227-.181-.634-1.952-.459-2.67-.187.017-.338.075-.42.191-.367.508.093 2.933.582 3.248.257.169 1.54-.553 2.176-1.095.105.145.305.158.553.158.326-.012.782-.06 1.103-.158.192.45.423.972.613 1.388 4.47-1.032 7.803-5.037 7.803-9.82 0-5.566-4.512-10.078-10.078-10.078z", ' fill-rule="evenodd"');

const githubSvg = (size: number): string =>
  fill(size, "M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z", ' fill-rule="evenodd" clip-rule="evenodd"');

const wikiSvg = (size: number): string => stroke(size, '<path d="M3 5l4 14 4-10 4 10 4-14"/>', 2.2);

const redditSvg = (size: number): string =>
  fill(size, "M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.703zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.095.324.324 0 0 0 0 .46c.928.927 2.455.992 2.947.992.492 0 2.019-.065 2.947-.992a.324.324 0 0 0-.46-.46c-.675.674-1.84.77-2.487.77-.647 0-1.812-.096-2.487-.77a.327.327 0 0 0-.229-.095z");

const discordSvg = (size: number): string =>
  fill(size, "M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.7 1.3a18 18 0 0 0-5.4 0L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9-.2 13.5.2 18a20 20 0 0 0 6 3l1.3-2.1a13 13 0 0 1-2-.9l.5-.4a14.2 14.2 0 0 0 12 0l.5.4a13 13 0 0 1-2 .9L17.8 21a20 20 0 0 0 6-3c.5-5.2-.8-9.6-3.5-13.6zM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4 0-1.3.9-2.4 2.1-2.4s2.1 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4zm7 0c-1.2 0-2.1-1.1-2.1-2.4 0-1.3.9-2.4 2.1-2.4s2.1 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4z");

const telegramSvg = (size: number): string =>
  fill(size, "M21.9 3.6a1 1 0 0 0-1.3-.9L2.5 9.8a1 1 0 0 0 0 1.8l4.7 1.7 1.8 5.6a.9.9 0 0 0 1.5.4l2.7-2.7 4.7 3.5a1 1 0 0 0 1.6-.6l2.4-15.9zM9.4 13.8l8.6-6.9-6.8 8-.3 3-1.5-4.1z");

const xSvg = (size: number): string =>
  fill(size, "M18.2 2.2h3.3l-7.2 8.2 8.5 11.4h-6.6l-5.2-6.8-6 6.8H1.7l7.7-8.8L1.2 2.2H8l4.7 6.2 5.5-6.2zm-1.2 17.6h1.8L7.1 4.1H5.2l11.8 15.7z");

const ENGINE_SVG: Record<string, (size: number) => string> = {
  g: googleSvg,
  y: yandexSvg,
  a: googleAiSvg,
  d: duckDuckGoSvg,
  gh: githubSvg,
  w: wikiSvg,
  r: redditSvg,
};

/** An engine's logo. Static markup, safe for innerHTML. */
export const engineSvg = (k: string, size: number): string => (ENGINE_SVG[k] ?? searchSvg)(size);

/** Content of a web search chip (logo + name), written into the page at build time. */
export const chipInner = (e: Engine, size: number): string => `${engineSvg(e.k, size)}<span>${e.n}</span>`;

/** The logo FMHY shows in place of these extra-link labels; null keeps the label as text. */
export function extraSvg(label: string, size: number): string | null {
  const l = label.trim().toLowerCase();
  if (l === "github") return githubSvg(size);
  if (l === "discord") return discordSvg(size);
  if (l === "telegram") return telegramSvg(size);
  if (l === "subreddit" || l === "reddit") return redditSvg(size);
  return l === "x" || l === "twitter" ? xSvg(size) : null;
}

// ---------------------------------------------------------------- Category & marker icons
// Crisp monochrome outline SVGs (24x24, currentColor) — no emoji, no external sprite request.
const ICON_PATHS: Readonly<Record<string, string>> = {
  privacy: '<path d="M12 3 5 6v6c0 4.5 3 8.1 7 9 4-.9 7-4.5 7-9V6l-7-3z"/><path d="m9.2 12.2 1.9 1.9 3.7-3.9"/>',
  ai: '<path d="M12 5V3"/><circle cx="12" cy="2.5" r=".7" fill="currentColor"/><rect x="5" y="7" width="14" height="12" rx="3"/><path d="M2 12h3M19 12h3"/><circle cx="9.5" cy="12.5" r="1" fill="currentColor"/><circle cx="14.5" cy="12.5" r="1" fill="currentColor"/><path d="M9.5 16h5"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m10.5 9.5 5 2.5-5 2.5v-5z"/>',
  audio: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  gaming: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><path d="M7.5 10v4M5.5 12h4"/><circle cx="15" cy="11" r=".7" fill="currentColor"/><circle cx="17.5" cy="13" r=".7" fill="currentColor"/>',
  reading: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 1z"/>',
  downloading: '<path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M4 17.5v1A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-1"/>',
  torrenting: '<path d="M6 4v7a6 6 0 0 0 12 0V4"/><path d="M6 8h4M14 8h4M6 4h4v4H6zM14 4h4v4h-4z"/>',
  educational: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6 11.2V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.8"/><path d="M21.5 9.5v5.5"/>',
  mobile: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18h3"/>',
  "linux-macos": '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7.5 9.5 3 2.5-3 2.5M12.5 14.5h4"/>',
  "non-english": '<path d="M4 6h10M9 4v2"/><path d="M12.5 6c-.5 4-3.5 7.5-7 9"/><path d="M6.5 9c1.2 2.2 3.2 4 5.5 5"/><path d="m13 20 3.5-8.5L20 20"/><path d="M14.3 17.2h4.4"/>',
  misc: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  "system-tools": '<rect x="3.5" y="4.5" width="17" height="11.5" rx="2"/><path d="M2 19h20"/>',
  "file-tools": '<rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5"/><path d="M10 12.5h4"/>',
  "internet-tools": '<path d="m15.5 7.5-6.6 6.6a2.5 2.5 0 0 0 3.5 3.5l6.8-6.8a4.2 4.2 0 0 0-6-6L6.4 11.6a6 6 0 0 0 8.5 8.5l5.1-5.1"/>',
  "social-media-tools": '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h1A2.5 2.5 0 0 1 4 13.5z"/>',
  "text-tools": '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  "gaming-tools": '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  "image-tools": '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15.5-4.5-4.5L7 20"/>',
  "video-tools": '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
  "developer-tools": '<path d="m8.5 8-4.5 4 4.5 4"/><path d="m15.5 8 4.5 4-4.5 4"/><path d="m13.5 5.5-3 13"/>',
  storage: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  posts: '<path d="M4 5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M18 8h2a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2h-2"/><path d="M8 8h6M8 12h6M8 16h4"/>',
  nsfw: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
  index: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.5 9h17M3.5 15h17"/>',
};

const FILLED_ICONS: Readonly<Record<string, string>> = {
  star: "M12 2.6l2.84 5.75 6.35.92-4.6 4.48 1.09 6.32L12 17.08l-5.68 2.99 1.09-6.32-4.6-4.48 6.35-.92z",
  top: "M10.5 4l2.47 6.1 6.57.46-5.04 4.24 1.59 6.39-5.59-3.49-5.59 3.49 1.59-6.39-5.04-4.24 6.57-.46zM19.5 0l1.3 3.7 3.7 1.3-3.7 1.3-1.3 3.7-1.3-3.7L14.5 5l3.7-1.3z",
};

export const ICON_IDS: readonly string[] = [...Object.keys(ICON_PATHS), ...Object.keys(FILLED_ICONS)];

/** A category or line-marker SVG. Static markup, safe for innerHTML. */
export function iconSvg(id: string, size: number): string {
  const filled = FILLED_ICONS[id];
  if (filled) return fill(size, filled);
  const path = ICON_PATHS[id];
  return path ? stroke(size, path, 1.85) : searchSvg(size);
}
