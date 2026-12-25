import { describe, expect, test } from "bun:test";
import { HUE, NAV, NSFW_KEY, PAGES, POSTS_KEY } from "../src/shared/pages";
import { monogram, STARTER } from "../src/shared/starter";
import { ICON_IDS, iconSvg } from "../src/shared/svg";

describe("navigation", () => {
  test("every page is listed exactly once, so none is unreachable from home or the sidebar", () => {
    const listed = NAV.flatMap((g) => g.pages);
    expect([...listed].sort()).toEqual(PAGES.map((p) => p.k).sort());
  });
  test("every page, Posts, NSFW and line marker has an outline SVG icon", () => {
    for (const id of [...PAGES.map((p) => p.k), POSTS_KEY, NSFW_KEY, "star", "top", "index"]) {
      expect(ICON_IDS).toContain(id);
      expect(iconSvg(id, 20)).toContain("<svg ");
    }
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
