import { describe, expect, test } from "bun:test";
import { blocks, postHref } from "../src/shared/markdown";

describe("post markdown", () => {
  test("lines wrapped in the source are one paragraph, or one list item", () => {
    expect(blocks(":::info\nThese threads\ncontain\n:::\n\n- one\n  continued\n- two\n\ntail")).toEqual([
      { t: "open", kind: "info" },
      { t: "p", text: "These threads contain" },
      { t: "close" },
      { t: "li", text: "one continued" },
      { t: "li", text: "two" },
      { t: "p", text: "tail" },
    ]);
  });
  test("thematic breaks are rules, not literal asterisks; headings end a paragraph", () => {
    expect(blocks("a\n***\n# T\nb")).toEqual([{ t: "p", text: "a" }, { t: "hr" }, { t: "h", level: 1, text: "T" }, { t: "p", text: "b" }]);
  });
  test("links stay in the app for FMHY's own pages and held posts, naming the section", () => {
    const pages = new Set(["video"]);
    const posts = new Set(["dec"]);
    const to = (u: string) => postHref(u, pages, posts);
    expect(to("https://fmhy.net/video#download-sites")).toBe("#video?sec=download-sites");
    expect(to("/video")).toBe("#video");
    expect(to("https://fmhy.net/posts/dec")).toBe("#posts/dec");
    // an older post is not held here: go to FMHY rather than bouncing to the list
    expect(to("https://fmhy.net/posts/jan-2024")).toBe("https://fmhy.net/posts/jan-2024");
    expect(to("https://fmhy.net/other/discord")).toBe("https://fmhy.net/other/discord");
    expect(to("javascript:alert(1)")).toBe("");
  });
});
