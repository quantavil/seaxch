import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { removePin } from "../src/app/pins";
import { addRecent, clearRecents, prefs, removeRecent } from "../src/app/store";

beforeAll(() => {
  // the store announces changes on the document
  (globalThis as any).document ??= {};
  (globalThis as any).document.dispatchEvent = () => true;
});
beforeEach(() => {
  prefs.recents = [];
  prefs.pins = [];
  prefs.own = true;
});
const urls = () => prefs.recents.map((r) => r[0]);

describe("Recent and shelf history", () => {
  test("one site however its address is written; in-app addresses are not sites", () => {
    addRecent("https://www.videolan.org", "VLC", "videolan.org");
    addRecent("https://videolan.org/", "VLC", "videolan.org");
    addRecent("#posts/dec-2026", "A post", "");
    expect(prefs.recents).toEqual([["https://videolan.org/", "VLC", "videolan.org", 2]]);
  });
  test("undoing a dismissal restores the place and the visit count", () => {
    for (const n of ["a", "b", "b", "c"]) addRecent(`https://${n}.example/`, n, `${n}.example`);
    const before = structuredClone(prefs.recents);
    removeRecent("https://b.example/")!();
    expect(prefs.recents).toEqual(before);
  });
  test("undoing a clear keeps what was opened since, without doubles", () => {
    addRecent("https://a.example/", "a", "a.example");
    addRecent("https://b.example/", "b", "b.example");
    const undo = clearRecents();
    addRecent("https://a.example", "a", "a.example");
    undo();
    expect(urls()).toEqual(["https://a.example", "https://b.example/"]);
  });
  test("undoing a removed pin puts it back where it was", () => {
    prefs.pins = [["https://a.example/", "A"], ["https://b.example/", "B"], ["https://c.example/", "C"]];
    const undo = removePin("https://a.example/")!;
    expect(prefs.pins.map((p) => p[1])).toEqual(["B", "C"]);
    undo();
    expect(prefs.pins.map((p) => p[1])).toEqual(["A", "B", "C"]);
  });
});
