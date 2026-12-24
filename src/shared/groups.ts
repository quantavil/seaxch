/**
 * Intent layer on top of FMHY's 23 pages: the home screen's library index. FMHY names pages after its own
 * file layout ("Misc", "Gaming Tools"); people arrive with a job to do. Every page key from PAGES appears
 * in exactly one group (guarded by test/groups.test.ts), so nothing becomes unreachable.
 */
type Group = { n: string; pages: readonly string[] };

export const GROUPS: readonly Group[] = [
  { n: "Watch & listen", pages: ["video", "audio"] },
  { n: "Read & learn", pages: ["reading", "educational", "non-english"] },
  { n: "Play", pages: ["gaming", "gaming-tools"] },
  { n: "Get software", pages: ["mobile", "linux-macos", "system-tools", "downloading", "torrenting"] },
  { n: "Make & edit", pages: ["image-tools", "video-tools", "text-tools", "file-tools"] },
  { n: "AI & code", pages: ["ai", "developer-tools"] },
  { n: "Privacy & web", pages: ["privacy", "internet-tools", "social-media-tools"] },
  { n: "Odds & ends", pages: ["misc", "storage"] },
];

/** page key -> group, for the page view's subtitle. */
export const GROUP_OF: Record<string, Group> = Object.fromEntries(GROUPS.flatMap((g) => g.pages.map((p) => [p, g])));

export { STARTER, monogram } from "./starter";
