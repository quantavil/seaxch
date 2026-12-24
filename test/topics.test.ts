import { beforeAll, describe, expect, test } from "bun:test";
import { best, toTopics } from "../src/app/model";
import { descParts } from "../src/app/render";
import { buildTopicIndex, searchTopics, type TopicIndex } from "../src/app/topics";
import { PAGES } from "../src/shared/pages";
import { parsePage } from "../src/shared/parse";
import { DOCS, hasDocs } from "./helpers";

const all = () => true;

describe("topic search (synthetic)", () => {
  const link = (n: string, mark = "") => `* ${mark}[${n}](https://${n.toLowerCase()}.example/) - x`;
  const page = (k: string, title: string, ...lines: string[]) => parsePage(k, title, lines.join("\n")).page;
  const ix = buildTopicIndex(
    toTopics([
      page("file-tools", "File Tools", "# ► PDF Tools", "## ▷ Online PDF Toolkits", link("One", "⭐ "), link("Two"), "## ▷ Lonely PDF", link("Solo")),
      page("mobile", "Android / iOS", "# ► Android", "## ▷ Anime Apps", link("Droid"), link("Droid2")),
      page("video", "Movies / TV / Anime", "# ► Streaming", "## ▷ Anime Streaming", link("Web"), link("Web2")),
    ]),
  );
  const names = (q: string) => searchTopics(ix, q, all).map((t) => t.sb);

  test("a word the heading lacks does not veto it", () => expect(names("pdf editor")).toEqual(["Online PDF Toolkits"]));
  test("a single link is not a topic", () => expect(names("lonely")).toEqual([]));
  test("half-typed words match", () => expect(names("toolk")).toEqual(["Online PDF Toolkits"]));
  test("platform lists answer only when the platform is asked for", () => {
    expect(names("anime")[0]).toBe("Anime Streaming");
    expect(names("anime android")[0]).toBe("Anime Apps");
  });
  test("every meaningful word must be there", () => expect(names("pdf recorder")).toEqual([]));
  test("one character asks nothing", () => expect(names("a")).toEqual([]));
  test("picks come first, otherwise FMHY's order", () => {
    const [t] = toTopics([page("t", "T", "# ► S", link("Plain"), link("Star", "⭐ "), link("Top", "🌟 "))]);
    expect(best(t!.rows).map((r) => r.n)).toEqual(["Top", "Star", "Plain"]);
  });
  test("names echoed by a row's own links leave the description", () => {
    const x: [string, string][] = [["CLI", "u"], ["Cloudflare Speed Test", "u"], ["GitHub", "u"]];
    expect(descParts({ d: "CLI, Cloudflare Speed Test / GitHub - Speed Tests", x })).toEqual(["Speed Tests"]);
    expect(descParts({ d: "Movies / TV", x })).toEqual(["Movies", "TV"]);
  });
});

describe.skipIf(!hasDocs)("topic search on the real dataset", () => {
  let ix: TopicIndex;
  beforeAll(async () => {
    const pages = [];
    for (const pg of PAGES) pages.push(parsePage(pg.k, pg.n, await Bun.file(`${DOCS}/${pg.k}.md`).text()).page);
    ix = buildTopicIndex(toTopics(pages));
  });
  test("common jobs lead to the list that answers them", () => {
    for (const [q, heading] of [
      ["password manager", "Password Managers"],
      ["pdf editor", "Online PDF Toolkits"],
      ["adblock", "Adblocking"],
      ["ad blocker", "Adblocking"],
      ["torrent client", "Torrent Clients"],
      ["watch movies", "Stream Aggregators"],
      ["movies", "Stream Aggregators"],
      ["anime", "Anime Streaming"],
      ["video editor", "Video Editors"],
      ["image upscaler", "Upscale / Restore"],
      ["screen recorder", "Screen Recording"],
    ] as const) {
      const [top] = searchTopics(ix, q, all);
      expect([q, top && (top.sb || top.sc)]).toEqual([q, heading]);
    }
  });
});
