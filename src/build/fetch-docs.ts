/** Download the upstream markdown pages into .cache/docs (used by `bun run build` and `bun test`). */
import { mkdir } from "node:fs/promises";
import { JSDELIVR_BASE, PAGES, RAW_BASE } from "../shared/pages";

export const DOCS_DIR = ".cache/docs";
const UA = "seaxch-build";
const RETRYABLE = new Set([403, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** GET with backoff. A refusal that will not change (404 and the like) is not asked again. */
export async function fetchWithRetry(url: string, attempts: number, accept?: string): Promise<string> {
  const headers: Record<string, string> = { "User-Agent": UA };
  if (accept) headers.Accept = accept;
  for (let attempt = 1; ; attempt++) {
    let failure: unknown;
    let status = 0;
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(25_000) });
      if (res.ok) return await res.text();
      status = res.status;
      failure = new Error(`HTTP ${status}`);
    } catch (e) {
      failure = e; // network or timeout: worth another go
    }
    if (attempt >= attempts || (status && !RETRYABLE.has(status))) throw failure;
    await sleep(300 * 2 ** (attempt - 1));
  }
}

/**
 * Reads files under fmhy/edit's docs/ from GitHub, falling back to jsDelivr. Once GitHub has failed
 * (common on shared CI and Cloudflare IPs) the mirror goes first for the rest of the run.
 */
export function docsFetcher(onFallback?: () => void): (path: string) => Promise<string> {
  let preferMirror = false;
  return async (path) => {
    const urls = [RAW_BASE + path, JSDELIVR_BASE + path];
    if (preferMirror) urls.reverse();
    try {
      return await fetchWithRetry(urls[0]!, 2);
    } catch {
      const text = await fetchWithRetry(urls[1]!, 3);
      if (!preferMirror) {
        preferMirror = true;
        onFallback?.();
      }
      return text;
    }
  };
}

export async function fetchDocs(dir = DOCS_DIR, log = console.log): Promise<void> {
  await mkdir(dir, { recursive: true });
  const queue = [...PAGES];
  const read = docsFetcher(() => log("  using jsDelivr mirror for remaining upstream pages"));
  let failed = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try {
          await Bun.write(`${dir}/${p.k}.md`, await read(`${p.k}.md`));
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
