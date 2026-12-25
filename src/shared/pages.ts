/**
 * The link-list pages of FMHY, in upstream (single-page) order.
 *
 * Deliberately NOT included (verified against fmhy/edit/docs):
 *   unsafe.md        a list of sites to AVOID (malware). Indexing it would put bad sites in search results.
 *   beginners-guide  prose guide, not a link directory
 *   index, feedback, posts, startpage, sandbox   site chrome, no link lists
 *   posts/*, other/* blog posts and contributing docs
 * When FMHY adds a page, add it here and to NAV, EMOJI and HUE below (test/nav.test.ts checks).
 */
export const PAGES: readonly { k: string; n: string; file?: string }[] = [
  { k: "privacy", n: "Adblocking / Privacy" },
  { k: "ai", n: "Artificial Intelligence" },
  { k: "mobile", n: "Android / iOS" },
  { k: "audio", n: "Music / Podcasts / Radio" },
  { k: "developer-tools", n: "Developer Tools" },
  { k: "downloading", n: "Downloading" },
  { k: "educational", n: "Educational" },
  { k: "file-tools", n: "File Tools" },
  { k: "gaming-tools", n: "Gaming Tools" },
  { k: "gaming", n: "Gaming / Emulation" },
  { k: "image-tools", n: "Image Tools" },
  { k: "internet-tools", n: "Internet Tools" },
  { k: "linux-macos", n: "Linux / macOS" },
  { k: "misc", n: "Miscellaneous" },
  { k: "non-english", n: "Non-English" },
  { k: "reading", n: "Books / Comics / Manga" },
  { k: "social-media-tools", n: "Social Media Tools" },
  { k: "storage", n: "Storage" },
  { k: "system-tools", n: "System Tools" },
  { k: "text-tools", n: "Text Tools" },
  { k: "torrenting", n: "Torrenting" },
  { k: "video-tools", n: "Video Tools" },
  { k: "video", n: "Movies / TV / Anime" },
  { k: "posts", n: "Monthly Updates (Dec 2026)", file: "posts/dec-2026" },
];

export const NSFW_KEY = "nsfw";
export const NSFW_TITLE = "NSFW";
export const RAW_BASE = "https://raw.githubusercontent.com/fmhy/edit/main/docs/";

/**
 * Counts always render with en-US grouping. A bare toLocaleString() follows the
 * reader's locale, so the same number is printed differently by the server and
 * by the client (e.g. "1,234" then "1 234").
 */
export const fmtCount = (n: number) => n.toLocaleString("en-US");

/** FMHY's sidebar: its three groups in its order. The home grid and the page sidebar both follow it. */
export const NAV: readonly { n: string; pages: readonly string[] }[] = [
  { n: "Wiki", pages: ["privacy", "ai", "video", "audio", "gaming", "reading", "downloading", "torrenting", "educational", "mobile", "linux-macos", "non-english", "misc"] },
  { n: "Tools", pages: ["system-tools", "file-tools", "internet-tools", "social-media-tools", "text-tools", "gaming-tools", "image-tools", "video-tools", "developer-tools"] },
  { n: "More", pages: ["storage", "posts"] },
];

/**
 * Twemoji names, keyed by the id used in the page (`emoji.<hash>.svg#id`): a page's sidebar icon (the ones
 * FMHY shows) or a line marker. The build packs exactly these into one sprite.
 */
export const EMOJI: Readonly<Record<string, string>> = {
  privacy: "name-badge", ai: "robot", video: "television", audio: "musical-note", gaming: "video-game",
  reading: "green-book", downloading: "floppy-disk", torrenting: "cyclone", educational: "brain",
  mobile: "mobile-phone", "linux-macos": "penguin", "non-english": "globe-showing-asia-australia", misc: "file-folder",
  "system-tools": "laptop", "file-tools": "card-file-box", "internet-tools": "paperclip",
  "social-media-tools": "left-speech-bubble", "text-tools": "memo", "gaming-tools": "alien-monster",
  "image-tools": "camera", "video-tools": "videocassette", "developer-tools": "man-technologist", storage: "package", posts: "newspaper",
  [NSFW_KEY]: "no-one-under-eighteen",
  star: "star", top: "glowing-star", index: "globe-with-meridians",
};

/** Each category's accent, as an OKLCH hue: titles, names, the sidebar mark and its search cards take it. */
export const HUE: Readonly<Record<string, number>> = {
  privacy: 20, ai: 205, video: 250, audio: 230, gaming: 300, reading: 140, downloading: 265, torrenting: 220,
  educational: 355, mobile: 280, "linux-macos": 75, "non-english": 165, misc: 95, "system-tools": 215,
  "file-tools": 45, "internet-tools": 190, "social-media-tools": 240, "text-tools": 60, "gaming-tools": 315,
  "image-tools": 330, "video-tools": 10, "developer-tools": 150, storage: 55, posts: 180, [NSFW_KEY]: 0,
};
