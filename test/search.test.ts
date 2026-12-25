import { beforeAll, describe, expect, test } from "bun:test";
import { toTopics } from "../src/app/model";
import { buildIndex, search } from "../src/app/search";
import { PAGES } from "../src/shared/pages";
import { parsePage } from "../src/shared/parse";
import { DOCS, hasDocs } from "./helpers";

const F = { star: false, nsfw: false };

describe("search ranking (synthetic)", () => {
  const p = parsePage("t", "T", [
    "# ► S",
    "* [Pi-Hole](https://pi-hole.net/) - Network Adblocker",
    "* ⭐ [YouTube Tools](https://yt.example/) - youtube helpers",
    "* [YouTube](https://www.youtube.com/) - Video",
    "* [Some Tool](https://some.example/) - works with youtube too",
    "# ► Other",
    "* [YouTube](https://youtube.com) - Video again",
  ].join("\n")).page;
  const ix = buildIndex(toTopics([p]).flatMap((t) => t.rows));
  test("a starred prefix match outranks an unstarred exact match; duplicates collapse with placements kept", () => {
    const hits = search(ix, "youtube", F);
    expect(hits[0]!.n).toBe("YouTube Tools");
    expect(hits.map((r) => r.n)).toEqual(["YouTube Tools", "YouTube", "Some Tool"]);
  });
  test("without a star in play, an exact name still comes first", () => {
    const ix2 = buildIndex(toTopics([parsePage("t", "T", "# ► S\n* [Foo Bar](https://a.example/) - x\n* [Foo](https://b.example/) - y").page]).flatMap((t) => t.rows));
    expect(search(ix2, "foo", F)[0]!.n).toBe("Foo");
  });
  test("punctuation-insensitive names", () => expect(search(ix, "pihole", F)[0]!.n).toBe("Pi-Hole"));
  test("typo tolerance only kicks in when strict finds little", () => expect(search(ix, "youtbe", F).length).toBeGreaterThan(0));
  test("starred-only filter", () => expect(search(ix, "youtube", { ...F, star: true }).map((r) => r.n)).toEqual(["YouTube Tools"]));
  test("empty / punctuation-only queries return nothing", () => {
    expect(search(ix, "  ", F)).toEqual([]);
    expect(search(ix, "...", F)).toEqual([]);
  });
});

describe.skipIf(!hasDocs)("search quality on the real dataset", () => {
  let ix: ReturnType<typeof buildIndex>;
  beforeAll(async () => {
    const pages = [];
    for (const pg of PAGES) pages.push(parsePage(pg.k, pg.n, await Bun.file(`${DOCS}/${pg.k}.md`).text()).page);
    ix = buildIndex(toTopics(pages).flatMap((t) => t.rows));
  });
  test("well-known sites are the top hit", () => {
    for (const [q, name] of [["ublock", /ublock origin/i], ["libgen", /libgen|library genesis/i], ["z-lib", /z-lib/i], ["vlc", /^vlc/i], ["1337x", /1337x/i], ["netflx", /netflix/i], ["pihole", /pi-?hole/i]] as const)
      expect(search(ix, q, F)[0]!.n).toMatch(name);
  });
  test("common queries stay responsive on ~20k rows", () => {
    for (const q of ["a", "an", "ani", "anim", "anime", "movie stream"]) {
      search(ix, q, F); // warm the query path before timing it
      const samples = Array.from({ length: 3 }, () => {
        const t = performance.now();
        search(ix, q, F);
        return performance.now() - t;
      }).sort((a, b) => a - b);
      expect(samples[1]).toBeLessThan(60);
    }
  });
  test("rare multiword fuzzy fallback remains bounded", () => {
    search(ix, "free music download", F);
    const t = performance.now();
    search(ix, "free music download", F);
    expect(performance.now() - t).toBeLessThan(200);
  });
});

test("a link is found by what its heading says it is for", () => {
  const p = parsePage("t", "T", "# ► Internet\n## ▷ Password Managers\n* ⭐ [Bitwarden](https://bitwarden.com/) - All Platforms").page;
  expect(search(buildIndex(toTopics([p]).flatMap((t) => t.rows)), "password manager", { star: false, nsfw: false }).map((r) => r.n)).toEqual(["Bitwarden"]);
});
