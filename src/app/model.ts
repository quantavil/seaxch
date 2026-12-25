import { urlKeys } from "../shared/links";
import { F_STAR, F_TOP, type Entry, type PageData, type Pair } from "../shared/types";

export type Row = {
  /** name, url, description */
  n: string;
  u: string;
  d: string;
  /** flags (F_STAR | F_INDEX | F_TOP) */
  f: number;
  /** mirrors, extra links */
  a: Pair[];
  x: Pair[];
  /** element id of its list on the page view (see Topic.id) */
  id: string;
  /** page key, page title, section, sub-section */
  pk: string;
  pn: string;
  sc: string;
  sb: string;
  /** canonical url: identity for collapsing duplicates and for pins */
  k: string;
  /** host without www */
  h: string;
  ns: boolean;
};

/** One FMHY heading with the links directly under it: "Password Managers", "Online PDF Toolkits". */
export type Topic = {
  pk: string;
  pn: string;
  /** element id on the page view: `sec-2` (links directly under a section) or `sec-2-1` (a sub-section) */
  id: string;
  sc: string;
  sb: string;
  rows: Row[];
};

const NONE: Pair[] = [];

/** Letters and digits only, lower-cased: how names are compared ("Pi-Hole" is "pihole"). */
export const squash = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

function entryRow(e: Entry, p: PageData, sc: string, sb: string, id: string): Row {
  const { k, h } = urlKeys(e[1]);
  return {
    n: e[0], u: e[1], d: e[2], f: e[3], a: e[4] ?? NONE, x: e[5] ?? NONE,
    id, pk: p.k, pn: p.n, sc, sb, k, h, ns: !!p.nsfw,
  };
}

export function toTopics(pages: PageData[]): Topic[] {
  const out: Topic[] = [];
  for (const p of pages) {
    p.s.forEach((s, i) => {
      const add = (entries: Entry[], sb: string, id: string) => {
        if (entries.length) out.push({ pk: p.k, pn: p.n, id, sc: s.n, sb, rows: entries.map((e) => entryRow(e, p, s.n, sb, id)) });
      };
      add(s.e, "", `sec-${i}`);
      s.b.forEach((b, j) => add(b.e, b.n, `sec-${i}-${j}`));
    });
  }
  return out;
}

/** FMHY's own judgement: 🌟 top pick, then ⭐ starred, then the rest. */
const rank = (r: Row): number => (r.f & F_TOP ? 0 : r.f & F_STAR ? 1 : 2);
export const isPick = (r: Row): boolean => rank(r) < 2;
/** Picks first, otherwise the order FMHY wrote them in (sort is stable). */
export const best = (rows: Row[]): Row[] => [...rows].sort((a, b) => rank(a) - rank(b));
