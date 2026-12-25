/**
 * Fetches FMHY's real Posts directory (fmhy/edit/docs/posts/*.md), reads each post's YAML frontmatter
 * (title, date, description), and builds:
 *   - a year-grouped `PageData` mirroring https://fmhy.net/posts (latest 12 link to `#posts/<slug>`, older to fmhy.net)
 *   - a lazy `posts.<hash>.json` bundle containing the markdown bodies of the latest 12 posts
 */
import type { PageData, Section } from "../shared/types";

const POSTS_API = "https://api.github.com/repos/fmhy/edit/contents/docs/posts";
const POSTS_SITE = "https://fmhy.net/posts/";
const NATIVE_POST_COUNT = 12;

type GhEntry = { name: string; download_url?: string; type: string };
export type PostMeta = {
  slug: string;
  title: string;
  date: string;
  description: string;
  author?: string;
  body?: string;
};
export type PostsBundle = {
  order: string[];
  items: Record<string, { t: string; d: string; a: string; b: string }>;
};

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

/** Parse minimal YAML frontmatter + author tag + markdown body from a VitePress post. */
function parsePost(slug: string, md: string): PostMeta | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(md);
  if (!m) return null;
  const front = m[1]!;
  let body = m[2]!.trim();
  const field = (key: string): string => {
    const line = new RegExp(`^${key}:\\s*(.*)$`, "m").exec(front);
    return line ? line[1]!.trim().replace(/^["']|["']$/g, "") : "";
  };
  const title = field("title") || slug;
  const rawDate = field("date");
  const dateMatch = /\d{4}-\d{2}-\d{2}/.exec(rawDate);
  const date = dateMatch ? dateMatch[0] : "";
  const description = field("description");
  const authMatch = /<Post\b[^>]*\bauthors=["']([^"']+)["'][^>]*\/?>/i.exec(body);
  const author = authMatch ? authMatch[1]!.trim() : "";
  body = body.replace(/<Post\b[^>]*\/?>\s*/gi, "").trim();
  return { slug, title, date, description, author, body };
}

function fmtDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
}

/** Group parsed posts by year, newest first, into a native Seaxch `PageData`. */
export function buildPostsPage(posts: readonly PostMeta[]): PageData {
  const nativeSlugs = new Set(posts.slice(0, NATIVE_POST_COUNT).filter((p) => p.body).map((p) => p.slug));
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
        const url = nativeSlugs.has(p.slug) ? `#posts/${encodeURIComponent(p.slug)}` : POSTS_SITE + encodeURIComponent(p.slug);
        return [p.title, url, d || p.description || "", 0];
      }),
    };
  });
  return { k: "posts", n: "Posts", h: "posts", s };
}

/** Build the lazy-loaded JSON payload containing the latest 12 post bodies. */
export function buildPostsBundle(posts: readonly PostMeta[]): PostsBundle {
  const latest = posts.slice(0, NATIVE_POST_COUNT).filter((p) => p.body);
  const items: PostsBundle["items"] = {};
  const order: string[] = [];
  for (const p of latest) {
    order.push(p.slug);
    items[p.slug] = { t: p.title, d: fmtDate(p.date) + (p.date ? `, ${p.date.slice(0, 4)}` : ""), a: p.author ?? "", b: p.body! };
  }
  return { order, items };
}

/** Fetch all posts from GitHub API + raw markdown (concurrency 3 with retry). */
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
          const meta = parsePost(slug, md);
          if (meta && meta.date) out.push(meta);
        } catch {
          /* skip individual post that failed to fetch */
        }
      }
    }),
  );
  if (!out.length) throw new Error("no posts fetched");
  out.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  // strip body from older posts so the cached snapshot stays small
  return out.map((p, i) => (i < NATIVE_POST_COUNT ? p : { slug: p.slug, title: p.title, date: p.date, description: p.description }));
}
