import { describe, expect, test } from "bun:test";
import { EMOJI, HUE, NAV, NSFW_KEY, PAGES, POSTS_KEY } from "../src/shared/pages";
import { monogram, STARTER } from "../src/shared/starter";
import { renderSprite } from "../src/build/sprite";

describe("navigation", () => {
  test("every page is listed exactly once, so none is unreachable from home or the sidebar", () => {
    const listed = NAV.flatMap((g) => g.pages);
    expect([...listed].sort()).toEqual(PAGES.map((p) => p.k).sort());
  });
  test("every page and NSFW has an icon, and the sprite holds them all", () => {
    const svg = renderSprite(EMOJI);
    for (const id of [...PAGES.map((p) => p.k), POSTS_KEY, NSFW_KEY, "star", "top", "index"]) expect(svg).toContain(`<view id="${id}"`);
  });
  test("every page and NSFW has a colour", () => {
    expect(Object.keys(HUE).sort()).toEqual([...PAGES.map((p) => p.k), POSTS_KEY, NSFW_KEY].sort());
  });
  test("starter links are well formed", () => {
    for (const s of STARTER) expect(() => new URL(s.u)).not.toThrow();
  });
  test("monogram takes the first letter or digit", () => {
    expect(monogram("movy")).toBe("M");
    expect(monogram("  4chan")).toBe("4");
    expect(monogram("!!!")).toBe("•");
  });
});
