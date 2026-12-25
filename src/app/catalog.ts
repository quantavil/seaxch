/** The loaded dataset: which pages exist, the search index over them, and the opt-in NSFW page. */
import type { PageData } from "../shared/types";
import { loadNsfw } from "./data";
import { toTopics, type Topic } from "./model";
import { buildIndex, type Index } from "./search";
import { prefs, save } from "./store";
import { showToast } from "./toast";
import { buildTopicIndex, type TopicIndex } from "./topics";

let base: PageData[] = [];
let pages: PageData[] = [];
let nsfwPage: PageData | null = null;
/** Built on first use (or in idle time after boot): ~20k rows are parsed and lower-cased, which first paint and the page views do not need. */
let topics: Topic[] | undefined;
let ix: Index | undefined;
let topicIx: TopicIndex | undefined;

const getTopics = () => (topics ??= toTopics(pages));
export const getIx = () => (ix ??= buildIndex(getTopics().flatMap((t) => t.rows)));
export const getTopicIx = () => (topicIx ??= buildTopicIndex(getTopics()));
export const visiblePages = () => pages.filter((p) => !p.nsfw || prefs.nsfw);

/** Take the pages the boot merged (seed + stored); the NSFW page is re-attached when it is loaded. */
export function setPages(next: PageData[]): void {
  base = next;
  nsfwPage = null;
  rebuild();
}

function rebuild(): void {
  pages = nsfwPage ? [...base.filter((p) => !p.nsfw), nsfwPage] : base.filter((p) => !p.nsfw);
  topics = ix = topicIx = undefined;
}

export async function ensureNsfw(): Promise<boolean> {
  if (!prefs.nsfw) return false;
  if (nsfwPage) return true;
  try {
    nsfwPage = await loadNsfw();
    if (nsfwPage) rebuild();
    return !!nsfwPage;
  } catch {
    showToast("Could not load the NSFW list. Check your connection and try again.");
    return false;
  }
}

export function syncNsfwTile(): void {
  const t = document.getElementById("t-nsfw");
  if (!t) return;
  const on = !!(prefs.nsfw && nsfwPage);
  t.classList.toggle("off", !on);
  t.querySelector("i")!.textContent = on ? nsfwPage!.s.slice(0, 3).map((x) => x.n.split(" / ")[0]).join(", ") : "Off";
}

/** While off, the NSFW row is a switch: one tap turns it on, loads the list and opens it. */
export function bindNsfwTile(): void {
  document.getElementById("t-nsfw")?.addEventListener("click", async (e) => {
    if (prefs.nsfw) return;
    e.preventDefault();
    prefs.nsfw = true;
    await ensureNsfw();
    if (!nsfwPage) prefs.nsfw = false;
    save();
    syncNsfwTile();
    if (nsfwPage) location.hash = "#nsfw";
  });
}
