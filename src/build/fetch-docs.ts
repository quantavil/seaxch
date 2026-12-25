/** Download the upstream markdown pages into .cache/docs (used by `bun run build` and `bun test`). */
import { mkdir } from "node:fs/promises";
import { PAGES, RAW_BASE } from "../shared/pages";

export const DOCS_DIR = ".cache/docs";
const UA = "seaxch-build";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function fetchWithRetry(url: string): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) return await res.text();
      if (!RETRYABLE.has(res.status) || attempt === 4) throw new Error(`HTTP ${res.status}`);
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
      if (attempt === 4) break;
    }
    await sleep(400 * 2 ** (attempt - 1));
  }
  throw lastErr;
}

export async function fetchDocs(dir = DOCS_DIR, log = console.log): Promise<void> {
  await mkdir(dir, { recursive: true });
  const queue = [...PAGES];
  let failed = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try {
          await Bun.write(`${dir}/${p.k}.md`, await fetchWithRetry(RAW_BASE + (p.file ?? p.k) + ".md"));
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
