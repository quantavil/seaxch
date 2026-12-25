/**
 * Lazy-loaded native reader for FMHY's latest 12 posts (`#posts/<slug>`).
 * Renders markdown strictly via DOM APIs (no innerHTML), rewrites internal `fmhy.net/<page>` links
 * straight to Seaxch hashes, and never adds external image hosts to CSP.
 */
import { blocks, postHref } from "../shared/markdown";
import { PAGES, POSTS_KEY } from "../shared/pages";
import { el } from "./dom";
import { anchor } from "./nav";
import { icon } from "./render";
import { isMounted, mount, outlineNav } from "./section-view";
import { prefs } from "./store";
import { showToast } from "./toast";

type PostItem = { t: string; d: string; a: string; b: string };
type PostsBundle = { order: string[]; items: Record<string, PostItem> };

const PAGE_KEYS = new Set(PAGES.map((p) => p.k));
let cache: Promise<PostsBundle | null> | undefined;

function loadPosts(): Promise<PostsBundle | null> {
  if (!__POSTS__) return Promise.resolve(null);
  return (cache ??= fetch(__POSTS__)
    .then((r) => {
      if (!r.ok) throw new Error(`posts: HTTP ${r.status}`);
      return r.json() as Promise<PostsBundle>;
    })
    .catch(() => {
      cache = undefined; // offline now is not offline for good
      return null;
    }));
}

type Href = (raw: string) => string;

/** Render inline markdown (`**bold**`, `*italic*`, `` `code` ``, `[label](url)`) using safe DOM nodes. */
function appendInline(parent: HTMLElement, text: string, href: Href): void {
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parent.append(text.slice(last, m.index));
    last = m.index + m[0].length;
    const inner = (node: HTMLElement, s: string) => {
      appendInline(node, s, href);
      parent.append(node);
    };
    if (m[1] !== undefined) {
      const to = href(m[2]!);
      // not class "n": a link in running text is not a site to keep in Recent
      if (to) inner(anchor(to), m[1]);
      else parent.append(m[1]);
    } else if (m[3] !== undefined) inner(el("strong"), m[3]);
    else if (m[4] !== undefined) inner(el("em"), m[4]);
    else parent.append(el("code", "", m[5]));
  }
  if (last < text.length) parent.append(text.slice(last));
}

function renderMarkdown(md: string, href: Href, heading: (h: HTMLElement) => void): HTMLElement {
  const body = el("div", "post-body");
  let box: HTMLElement = body;
  let ul: HTMLUListElement | undefined;
  let n = 0;
  for (const b of blocks(md)) {
    if (b.t !== "li") ul = undefined;
    if (b.t === "open") {
      box = el("div", `callout callout-${b.kind}`);
      body.append(box);
    } else if (b.t === "close") box = body;
    else if (b.t === "hr") box.append(el("hr"));
    else if (b.t === "h") {
      const h = el(b.level <= 1 ? "h2" : "h3", "", b.text);
      h.id = `post-sec-${++n}`;
      box.append(h);
      if (b.level <= 1) heading(h);
    } else {
      const node = el(b.t === "li" ? "li" : "p", b.t === "li" ? "ln" : "");
      appendInline(node, b.text, href);
      if (b.t === "p") box.append(node);
      else {
        if (!ul) box.append((ul = el("ul")));
        ul.append(node);
      }
    }
  }
  return body;
}

/** `shown`: the view is already on screen. `open` is false once the reader has moved on. */
export async function showPost(slug: string, shown: boolean, open: () => boolean): Promise<void> {
  const id = `post ${slug} ${prefs.newTab} ${prefs.nsfw}`;
  if (shown && isMounted(id)) return;
  const bundle = await loadPosts();
  if (!open() || (shown && isMounted(id))) return;
  const post = bundle?.items[slug];
  if (!bundle || !post) {
    if (!bundle) showToast("Could not load that post. Check your connection and try again.");
    location.replace("#posts");
    return;
  }

  const doc = el("article", "doc");
  const top = el("div", "post-top");
  const back = el("a", "post-back", "\u2190 All posts");
  back.href = "#posts";
  top.append(back, anchor(`https://fmhy.net/posts/${encodeURIComponent(slug)}`, "post-ext", "Open on fmhy.net \u2197"));
  const h1 = el("h1");
  h1.append(icon(POSTS_KEY, 28), post.t);
  doc.append(top, h1);
  const meta = [post.d, post.a ? `by ${post.a}` : ""].filter(Boolean);
  if (meta.length) doc.append(el("p", "lede", meta.join(" \u00b7 ")));

  const nav = outlineNav();
  const posts = new Set(bundle.order);
  const self = `#posts/${encodeURIComponent(slug)}`;
  doc.append(renderMarkdown(post.b, (raw) => postHref(raw, PAGE_KEYS, posts), (h) => nav.add(h, self, false, () => {})));

  // Older / Newer post pager
  const at = bundle.order.indexOf(slug);
  if (at >= 0 && bundle.order.length > 1) {
    const pager = el("nav", "post-pager");
    pager.setAttribute("aria-label", "More posts");
    const step = (key: string | undefined, label: (t: string) => string) => {
      const other = key && bundle.items[key];
      if (!other) return el("span");
      const a = el("a", "", label(other.t));
      a.href = `#posts/${encodeURIComponent(key)}`;
      return a;
    };
    pager.append(step(bundle.order[at + 1], (t) => `\u2190 ${t}`), step(bundle.order[at - 1], (t) => `${t} \u2192`));
    doc.append(pager);
  }

  document.title = `${post.t} \u00b7 Seaxch`;
  mount(id, POSTS_KEY, doc, nav);
}
