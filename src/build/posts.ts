/**
 * Fetches FMHY's real Posts directory (fmhy/edit/docs/posts/*.md), reads each post's YAML frontmatter
 * (title, date, description), and builds a year-grouped `PageData` mirroring https://fmhy.net/posts.
 */
import type { PageData, Section } from "../shared/types";

const POSTS_API = "https://api.github.com/repos/fmhy/edit/contents/docs/posts";
const POSTS_SITE = "https://fmhy.net/posts/";

type GhEntry = { name: string; download_url?: string; type: string };
export type PostMeta = { slug: string; title: string; date: string; description: string };

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const UA = "seaxch-build";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function getText(url: string, accept?: string): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const headers: Record<string, string> = { "User-Agent": UA };
      if (accept) headers.Accept = accept;
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
      if (res.ok) return await res.text();
      if (!RETRYABLE.has(res.status) || attempt === 4) throw new Error(`HTTP ${res.status}`);
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
      if (attempt === 4) break;
    }
    await sleep(400 * 2 ** (attempt - 1));
  }
  throw lastErr;
}

/** Parse minimal YAML frontmatter (title, date, description) from a VitePress markdown post. */
function parsePostFrontmatter(slug: string, md: string): PostMeta | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md);
  if (!m) return null;
  const field = (key: string): string => {
    const line = new RegExp(`^${key}:\\s*(.*)$`, "m").exec(m[1]!);
    return line ? line[1]!.trim().replace(/^["']|["']$/g, "") : "";
  };
  const title = field("title") || slug;
  const rawDate = field("date");
  const dateMatch = /\d{4}-\d{2}-\d{2}/.exec(rawDate);
  const date = dateMatch ? dateMatch[0] : "";
  const description = field("description");
  return { slug, title, date, description };
}

function fmtDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
}

/** Group parsed posts by year, newest first, into a native Seaxch `PageData`. */
export function buildPostsPage(posts: readonly PostMeta[]): PageData {
  const byYear = new Map<string, PostMeta[]>();
  for (const p of posts) {
    const year = p.date.slice(0, 4) || "Other";
    let list = byYear.get(year);
    if (!list) {
      list = [];
      byYear.set(year, list);
    }
    list.push(p);
  }
  const years = [...byYear.keys()].sort((a, b) => (b === "Other" ? -1 : a === "Other" ? 1 : Number(b) - Number(a)));
  const s: Section[] = years.map((year) => {
    const items = byYear.get(year)!.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    return {
      n: year,
      b: [],
      e: items.map((p) => {
        const d = fmtDate(p.date);
        return [p.title, POSTS_SITE + encodeURIComponent(p.slug), d || p.description || "", 0];
      }),
    };
  });
  return { k: "posts", n: "Posts", h: "posts", s };
}

/** Fetch all posts from GitHub API + raw markdown frontmatter (concurrency 3 with retry). */
export async function fetchPosts(): Promise<PostMeta[]> {
  const raw = await getText(POSTS_API, "application/vnd.github+json");
  const entries = JSON.parse(raw) as GhEntry[];
  const files = entries.filter((x) => x.type === "file" && x.name.endsWith(".md") && x.download_url);
  const queue = [...files];
  const out: PostMeta[] = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        try {
          const md = await getText(f.download_url!);
          const slug = f.name.replace(/\.md$/, "");
          const meta = parsePostFrontmatter(slug, md);
          if (meta && meta.date) out.push(meta);
        } catch {
          /* skip individual post that failed to fetch */
        }
      }
    }),
  );
  if (!out.length) throw new Error("no posts fetched");
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}
