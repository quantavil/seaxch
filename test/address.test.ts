import { describe, expect, test } from "bun:test";
import { typedUrl } from "../src/app/address";

describe("a typed address", () => {
  test.each([
    ["https://example.com/page", "https://example.com/page"],
    ["HTTP://Example.com", "http://example.com/"],
    ["github.com", "https://github.com/"],
    ["Github.COM", "https://github.com/"],
    ["www.site.museum", "https://www.site.museum/"],
    ["reddit.com/r/linux", "https://reddit.com/r/linux"],
    ["example.zip/file", "https://example.zip/file"],
    ["news.ycombinator.com?p=2", "https://news.ycombinator.com/?p=2"],
    ["localhost:3000", "http://localhost:3000/"],
    ["192.168.1.1", "http://192.168.1.1/"],
    ["site.io:8443/a#b", "https://site.io:8443/a#b"],
  ])("%s opens", (text, url) => expect(typedUrl(text)).toBe(url));

  test.each([
    "node.js",
    "vue.js",
    "mr.robot",
    "readme.md",
    "script.sh",
    "3.14",
    "1.2.3",
    "999.1.1.1",
    "e.g",
    "github",
    "github.",
    ".com",
    "best pdf editor",
    "github.com issues",
    "name@mail.com",
    "site:github.com",
    "javascript:alert(1)",
    "data:text/html,x",
    "file:///etc/passwd",
    "http:",
    "https://",
    "foo..com",
    "site.com:99999",
    "tcp/ip",
  ])("%s is searched", (text) => expect(typedUrl(text)).toBeNull());
});
