/** The reader's own places (shelf, then Lately) that match what is being typed: a home page goes to these first. */
import { urlKeys } from "../shared/links";
import { shelf } from "./pins";
import { prefs } from "./store";

export type Mine = {
  u: string;
  n: string;
  h: string;
  /** the query is how this name or address starts, so Enter should go there */
  strong: boolean;
};

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export function mine(term: string, limit = 3): Mine[] {
  const q = squash(term);
  if (q.length < 2) return [];
  const seen = new Set<string>();
  const out: Mine[] = [];
  for (const [u, n] of [...shelf(), ...prefs.recents]) {
    const { k, h } = urlKeys(u);
    if (seen.has(k)) continue;
    seen.add(k);
    const strong = squash(n).startsWith(q) || squash(h).startsWith(q);
    if (strong || (q.length > 2 && n.toLowerCase().split(/\s+/).some((w) => squash(w).startsWith(q)))) out.push({ u, n, h, strong });
  }
  return out.sort((a, b) => +b.strong - +a.strong).slice(0, limit);
}
