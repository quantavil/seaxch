import { afterEach, describe, expect, test } from "bun:test";
import { fetchWithRetry } from "../src/build/fetch-docs";

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});
function answer(...statuses: number[]) {
  const seen: number[] = [];
  globalThis.fetch = (async () => {
    const status = statuses[Math.min(seen.length, statuses.length - 1)]!;
    seen.push(status);
    return new Response("body", { status });
  }) as unknown as typeof fetch;
  return seen;
}

describe("build downloads", () => {
  test("a missing file is asked for once", async () => {
    const seen = answer(404);
    await expect(fetchWithRetry("https://x.invalid/a", 3)).rejects.toThrow("HTTP 404");
    expect(seen).toEqual([404]);
  });
  test("a busy server is asked again", async () => {
    const seen = answer(503, 200);
    expect(await fetchWithRetry("https://x.invalid/a", 3)).toBe("body");
    expect(seen).toEqual([503, 200]);
  });
});
