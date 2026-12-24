/**
 * Topic search: "password manager" should answer with FMHY's "Password Managers" list, not with whichever
 * link happens to carry those words in its name. Matches the query against the headings (sub-section,
 * section, page) with light stemming, so "editor" meets "Editing" and "torrents" meets "Torrent".
 */
import { isPick, type Topic } from "./model";

const split = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

function stem(w: string): string {
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && /(er|or)$/.test(w)) return w.slice(0, -2);
  return w.length > 4 && w.endsWith("e") ? w.slice(0, -1) : w;
}

/** Different words for one thing, keyed by stem. */
const SAME: Record<string, string> = {
  gam: "game", seri: "tv", show: "tv", ebook: "book", sub: "subtitle",
  mail: "email", conversion: "convert", compression: "compress", emulation: "emulate", watch: "stream",
};
const key = (w: string) => {
  const s = stem(w);
  return SAME[s] ? stem(SAME[s]) : s;
};
/** Headings that answer a word without containing it: a PDF "editor" is listed under "Toolkits". */
const RELATED: Record<string, string> = { edit: "toolkit" };
/** Pages for one platform: their lists answer only when the platform was asked for. */
const PLATFORM = new Set(["mobile", "linux-macos"]);

/** Words that sharpen a query but must not veto a topic: "pdf editor" still has to find "PDF Tools". */
const OPTIONAL = new Set(
  ["a", "the", "for", "to", "of", "and", "my", "on", "in", "best", "good", "free", "online", "get", "find", "listen", "tool", "app", "site", "website", "software", "program", "client", "editor", "maker", "service"].map(key),
);

type Words = { raw: string[]; keys: Set<string> };
const words = (s: string): Words => {
  const raw = split(s);
  return { raw, keys: new Set(raw.map(key)) };
};

export type TopicIndex = { t: Topic; leaf: Words; sec: Words; page: Words }[];

/** A single link is not a topic. */
export const buildTopicIndex = (topics: Topic[]): TopicIndex =>
  topics
    .filter((t) => t.rows.length > 1)
    .map((t) => ({ t, leaf: words(t.sb || t.sc), sec: words(t.sb ? t.sc : ""), page: words(t.pn) }));

/** Exact word (after stemming), or the start of a word while the reader is still typing it. */
const has = (w: Words, raw: string, k: string) => w.keys.has(k) || (raw.length > 2 && w.raw.some((x) => x.startsWith(raw)));

export function searchTopics(ix: TopicIndex, query: string, keep: (t: Topic) => boolean, limit = 3): Topic[] {
  const terms = split(query.toLowerCase().replace(/\bad[\s-]+block/g, "adblock"));
  if (terms.join("").length < 2) return [];
  const keyed = terms.map((raw) => ({ raw, k: key(raw) }));
  const onlyOptional = keyed.every((x) => OPTIONAL.has(x.k));

  const scored: { t: Topic; score: number }[] = [];
  for (const { t, leaf, sec, page } of ix) {
    let score = 0;
    let missed = false;
    let inLeaf = 0;
    let onPage = false;
    for (const { raw, k } of keyed) {
      const optional = !onlyOptional && OPTIONAL.has(k);
      const l = has(leaf, raw, k) || (!!RELATED[k] && leaf.keys.has(RELATED[k]!));
      const p = has(page, raw, k);
      const w = l ? 4 : has(sec, raw, k) ? 3 : p ? 1.5 : 0;
      if (l) inLeaf++;
      if (p) onPage = true;
      // the word as typed beats a relative of it: "editor" prefers "Video Editors" to "Video Editing"
      if (l && leaf.raw.some((x) => x.startsWith(raw))) score += 0.5;
      if (!w && !optional) {
        missed = true;
        break;
      }
      score += optional ? w / 4 : w;
    }
    if (missed || !keep(t)) continue;
    // a heading that is mostly what was asked beats one that merely mentions it
    score += (2 * inLeaf) / Math.max(leaf.keys.size, 1);
    // more FMHY picks, more likely the main list on the subject
    score += Math.min(t.rows.filter(isPick).length, 5) * 0.2;
    if (PLATFORM.has(t.pk) && !onPage) score -= 2;
    scored.push({ t, score });
  }
  // ties keep FMHY's order: the main list of a subject comes first there
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.t);
}
