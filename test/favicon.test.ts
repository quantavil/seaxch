import { describe, expect, test } from "bun:test";
import { FAVICON_HOST, faviconUrl } from "../src/shared/favicon";

describe("faviconUrl", () => {
  test("a site DuckDuckGo has no icon for keeps its letter tile", () => {
    expect(faviconUrl("https://1337x.to/")).toBe("");
  });
  test("uses the bare host without www", () => {
    expect(faviconUrl("https://www.movy.sx/path?q=1")).toBe(`${FAVICON_HOST}/ip3/movy.sx.ico`);
  });
  test.each(["http://localhost:3000/", "http://192.168.1.1/", "http://[::1]/", "http://nas.local/", "http://intranet/", "http://router.home.arpa/"])(
    "a private address is never sent out: %s",
    (url) => expect(faviconUrl(url)).toBe(""),
  );
  test("returns empty for non-http or invalid urls", () => {
    expect(faviconUrl("not a url")).toBe("");
    expect(faviconUrl("javascript:alert(1)")).toBe("");
  });
});
