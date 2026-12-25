import { PAGES } from "../src/shared/pages";
import { parsePage } from "../src/shared/parse";
import { emptyStats, unaccounted, type Stats } from "../src/shared/types";
const dir = process.argv[2] ?? ".cache/docs";
const tot = emptyStats();
const statKeys = Object.keys(tot) as (keyof Stats)[];
for (const p of PAGES) {
  const text = await Bun.file(`${dir}/${p.k}.md`).text();
  const t0 = performance.now();
  const r = parsePage(p.k, p.n, text);
  const ms = (performance.now() - t0).toFixed(1);
  const s = r.stats;
  const u = unaccounted(s);
  console.log(p.k.padEnd(20), `entries=${s.entries} links=${s.links} names=${s.names} alts=${s.alts} ex=${s.extras} int=${s.internal} ptr=${s.pointer} note=${s.note} prose=${s.prose} dupe=${s.dupe} bad=${s.bad} unacc=${u} secs=${r.page.s.length} ${ms}ms`);
  for (const k of statKeys) tot[k] += s[k];
  if (process.argv[3] === "-v") for (const [k, v] of Object.entries(r.samples)) if (k !== "pointer") for (const l of v.slice(0, 4)) console.log("   ", k, "|", l);
}
console.log("TOTAL", tot);
