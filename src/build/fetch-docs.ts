/** Download the upstream markdown pages into .cache/docs (used by `bun run build` and `bun test`). */
import { mkdir } from "node:fs/promises";
import { PAGES, RAW_BASE } from "../shared/pages";

export const DOCS_DIR = ".cache/docs";
const UA = "seaxch-build";

export async function fetchDocs(dir = DOCS_DIR, log = console.log): Promise<void> {
  await mkdir(dir, { recursive: true });
  const queue = [...PAGES];
  let failed = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try {
          const res = await fetch(RAW_BASE + (p.file ?? p.k) + ".md", {
            headers: { "User-Agent": UA },
            signal: AbortSignal.timeout(30_000),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await Bun.write(`${dir}/${p.k}.md`, await res.text());
        } catch (e) {
          failed++;
          log(`  ! ${p.k}: ${(e as Error).message}`);
        }
      }
    }),
  );
  if (failed) throw new Error(`${failed} page(s) failed to download`);
  log(`Downloaded ${PAGES.length} pages to ${dir}`);
}
