import uFuzzy from "@leeoniya/ufuzzy";
import { F_STAR, F_TOP } from "../shared/types";
import { squash, type Row } from "./model";

const OPTS: uFuzzy.Options = {
  unicode: true,
  interSplit: "[^\\p{L}\\d']+",
  intraBound: "\\p{L}\\d|\\d\\p{L}|\\p{Ll}\\p{Lu}",
  interBound: "[^\\p{L}\\d]",
  intraChars: "[\\p{L}\\d]",
  interLft: 1,
};

const STAR_WEIGHT = 1.5;

export type Index = {
  rows: Row[];
  hay: string[];
  /** lower-cased name with punctuation removed: "Pi-Hole" -> "pihole" */
  nn: string[];
  strict: uFuzzy;
  typo: uFuzzy;
};

export function buildIndex(rows: Row[]): Index {
  const nn = rows.map((r) => squash(r.n));
  const hay = rows.map((r, i) => {
    const plain = r.n.toLowerCase();
    // headings carry what a link is for: "Bitwarden" never says "password manager", its heading does
    return `${plain} ${r.h.toLowerCase()} ${r.d.toLowerCase()} ${r.sc.toLowerCase()} ${r.sb.toLowerCase()}` + (nn[i] !== plain ? ` ${nn[i]}` : "");
  });
  return { rows, hay, nn, strict: new uFuzzy(OPTS), typo: new uFuzzy({ ...OPTS, intraMode: 1 }) };
}

export type Filters = { star: boolean; nsfw: boolean };

function candidates(ix: Index, q: string): number[] {
  if (q.length < 2) {
    // one character: names that start with it
    const out: number[] = [];
    const qn = squash(q);
    if (qn) for (let i = 0; i < ix.rows.length; i++) if (ix.nn[i]!.startsWith(qn)) out.push(i);
    return out;
  }
  // Plain substring searches cover the common typing path without running
  // Unicode fuzzy matching across the entire directory on every keystroke.
  const terms = q.split(/\s+/).filter(Boolean);
  const exactPrefix: number[] = [];
  const exactName: number[] = [];
  const exactOtherStar: number[] = [];
  const exactOtherRest: number[] = [];
  const qn = squash(q);
  for (let i = 0; i < ix.hay.length; i++) {
    const h = ix.hay[i]!;
    const name = ix.nn[i]!;
    if (name.startsWith(qn)) exactPrefix.push(i);
    else if (name.includes(qn)) exactName.push(i);
    else if (terms.every((t) => h.includes(t))) {
      if (ix.rows[i]!.f & (F_STAR | F_TOP)) exactOtherStar.push(i);
      else exactOtherRest.push(i);
    }
  }
  const exact = exactPrefix.concat(exactName, exactOtherStar, exactOtherRest).slice(0, 1500);
  if (exact.length >= 5) return exact;
  const run = (uf: uFuzzy) => {
    const [idxs, info, order] = uf.search(ix.hay, q, 3, 1500);
    if (!idxs) return [];
    return info && order ? order.map((i) => info.idx[i]!) : idxs;
  };
  let found = exact;
  if (found.length < 5) {
    const seen = new Set(found);
    found = found.concat(run(ix.strict).filter((i) => !seen.has(i)));
  }
  if (found.length < 5) {
    // typo tolerant pass, keeping strict hits first
    const seen = new Set(found);
    found = found.concat(run(ix.typo).filter((i) => !seen.has(i)));
  }
  return found;
}

/** Ranking tiers on top of uFuzzy's order: exact name, name prefix, name contains, host contains, anything else. */
function tier(ix: Index, i: number, qn: string, terms: string[]): number {
  const n = ix.nn[i]!;
  if (n === qn) return 0;
  if (n.startsWith(qn)) return 1;
  if (n.includes(qn) || (terms.length > 1 && terms.every((t) => n.includes(t)))) return 2;
  if (squash(ix.rows[i]!.h).includes(qn)) return 3;
  return 4;
}

/** Matching links, best first, one per url. */
export function search(ix: Index, query: string, f: Filters, limit = 200): Row[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const qn = squash(q);
  if (!qn) return [];
  const terms = q.split(/\s+/).map(squash).filter(Boolean);

  const scored: { i: number; k: number; pos: number }[] = [];
  const idxs = candidates(ix, q);
  for (let pos = 0; pos < idxs.length; pos++) {
    const i = idxs[pos]!;
    const r = ix.rows[i]!;
    if (r.ns && !f.nsfw) continue;
    const starred = !!(r.f & (F_STAR | F_TOP));
    if (f.star && !starred) continue;
    // an FMHY star is worth 1.5 tiers: a starred name-prefix match outranks an unstarred exact match
    const bonus = r.f & F_TOP ? -0.25 : starred ? 0 : STAR_WEIGHT;
    scored.push({ i, k: tier(ix, i, qn, terms) + bonus, pos });
  }
  scored.sort((a, b) => a.k - b.k || a.pos - b.pos);

  // the same url listed in several places counts once, at its best rank
  const byUrl = new Map<string, Row>();
  for (const { i } of scored) {
    const r = ix.rows[i]!;
    if (!byUrl.has(r.k)) byUrl.set(r.k, r);
  }
  return [...byUrl.values()].slice(0, limit);
}
