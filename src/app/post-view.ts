/**
 * Lazy-loaded native reader for FMHY's latest 12 posts (`#posts/<slug>`).
 * Renders markdown strictly via DOM APIs (no innerHTML), rewrites internal `fmhy.net/<page>` links
 * straight to Seaxch hashes, and never adds external image hosts to CSP.
 */
import { PAGES, POSTS_KEY } from "../shared/pages";
import { $, el } from "./dom";
import { anchor } from "./nav";
import { emoji } from "./render";
import { sidebar } from "./section-view";

type PostItem = { t: string; d: string; a: string; b: string };
type PostsBundle = { order: string[]; items: Record<string, PostItem> };

const PAGE_KEYS = new Set(PAGES.map((p) => p.k));
let cache: Promise<PostsBundle | null> | undefined;

function loadPosts(): Promise<PostsBundle | null> {
  if (!__POSTS__) return Promise.resolve(null);
  return (cache ??= fetch(__POSTS__)
    .then((r) => (r.ok ? (r.json() as Promise<PostsBundle>) : null))
    .catch(() => null));
}

/** Rewrite internal `fmhy.net/<page>[#sec]` links into in-app `#<page>` links. */
function resolveHref(raw: string): string {
  try {
    const u = new URL(raw);
    if ((u.hostname === "fmhy.net" || u.hostname === "www.fmhy.net")) {
      const seg = u.pathname.replace(/^\/+|\/+$/g, "").split("/")[0] || "";
      if (PAGE_KEYS.has(seg)) return `#${seg}`;
      if (seg === "posts") {
        const slug = u.pathname.replace(/^\/posts\/?|\/+$/g, "");
        return slug ? `#posts/${slug}` : `#posts`;
      }
    }
    if (/^https?:$/i.test(u.protocol)) return u.href;
  } catch {
    /* ignore malformed URL */
  }
  return "";
}

/** Render inline markdown (`**bold**`, `*italic*`, `` `code` ``, `[label](url)`) using safe DOM nodes. */
function appendInline(parent: HTMLElement, text: string): void {
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parent.append(text.slice(last, m.index));
    if (m[1] !== undefined && m[2] !== undefined) {
      const href = resolveHref(m[2]);
      if (href) {
        const a = anchor(href, "n");
        appendInline(a, m[1]);
        parent.append(a);
      } else {
        parent.append(m[1]);
      }
    } else if (m[3] !== undefined) {
      const b = el("strong");
      appendInline(b, m[3]);
      parent.append(b);
    } else if (m[4] !== undefined) {
      const i = el("em");
      appendInline(i, m[4]);
      parent.append(i);
    } else if (m[5] !== undefined) {
      parent.append(el("code", "", m[5]));
    }
    last = re.lastIndex;
  }
  if (last < text.length) parent.append(text.slice(last));
}

function renderMarkdown(md: string): { body: HTMLElement; headings: { id: string; text: string }[] } {
  const body = el("div", "post-body");
  const headings: { id: string; text: string }[] = [];
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let ul: HTMLUListElement | null = null;
  let callout: HTMLElement | null = null;
  let n = 0;

  const target = () => callout ?? body;
  const flushList = () => {
    ul = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trim = line.trim();

    if (/^:::(info|tip|warning|danger|note)\b/i.test(trim)) {
      flushList();
      const kind = trim.slice(3).split(/\s/)[0]!.toLowerCase();
      callout = el("div", `callout callout-${kind}`);
      body.append(callout);
      continue;
    }
    if (trim === ":::" && callout) {
      flushList();
      callout = null;
      continue;
    }
    if (!trim) {
      flushList();
      continue;
    }

    const hm = /^(#{1,3})\s+(.+)$/.exec(trim);
    if (hm) {
      flushList();
      const level = hm[1]!.length;
      const text = hm[2]!.trim();
      const tag = level <= 1 ? "h2" : "h3";
      const h = el(tag, "", text);
      const id = `post-sec-${++n}`;
      h.id = id;
      target().append(h);
      if (tag === "h2") headings.push({ id, text });
      continue;
    }

    const bm = /^[-*]\s+(.+)$/.exec(trim);
    if (bm) {
      if (!ul) {
        ul = el("ul");
        target().append(ul);
      }
      const li = el("li", "ln");
      appendInline(li, bm[1]!);
      ul.append(li);
      continue;
    }

    flushList();
    const p = el("p");
    appendInline(p, trim);
    target().append(p);
  }
  return { body, headings };
}

export async function showPost(slug: string, view: HTMLElement): Promise<void> {
  const bundle = await loadPosts();
  const post = bundle?.items[slug];
  if (!bundle || !post) {
    // older post or unavailable bundle: bounce cleanly to the index or fmhy.net
    location.replace(`#posts`);
    return;
  }

  const fakePage = { k: POSTS_KEY, n: "Posts", h: "", s: [] };
  const doc = el("article", "doc");

  const top = el("div", "post-top");
  const back = el("a", "post-back", "\u2190 All posts");
  back.href = "#posts";
  const ext = anchor(`https://fmhy.net/posts/${encodeURIComponent(slug)}`, "post-ext", "Open on fmhy.net \u2197");
  top.append(back, ext);
  doc.append(top);

  const h1 = el("h1");
  h1.append(emoji(POSTS_KEY, 30), post.t);
  doc.append(h1);

  const metaParts = [post.d, post.a ? `by ${post.a}` : ""].filter(Boolean);
  if (metaParts.length) doc.append(el("p", "lede post-meta", metaParts.join(" \u00b7 ")));

  const { body, headings } = renderMarkdown(post.b);
  doc.append(body);

  // Older / Newer post pager
  const idx = bundle.order.indexOf(slug);
  if (idx >= 0 && bundle.order.length > 1) {
    const pager = el("nav", "post-pager");
    pager.setAttribute("aria-label", "More posts");
    const newer = idx > 0 ? bundle.order[idx - 1] : undefined;
    const older = idx < bundle.order.length - 1 ? bundle.order[idx + 1] : undefined;
    if (older && bundle.items[older]) {
      const a = el("a", "post-prev", `\u2190 ${bundle.items[older]!.t}`);
      a.href = `#posts/${encodeURIComponent(older)}`;
      pager.append(a);
    } else {
      pager.append(el("span"));
    }
    if (newer && bundle.items[newer]) {
      const a = el("a", "post-next", `${bundle.items[newer]!.t} \u2192`);
      a.href = `#posts/${encodeURIComponent(newer)}`;
      pager.append(a);
    }
    doc.append(pager);
  }

  const toc = el("nav", "toc");
  toc.setAttribute("aria-label", "On this page");
  if (headings.length) {
    const toggle = el("button", "toc-t", "On this page");
    toggle.type = "button";
    toggle.setAttribute("popovertarget", "post-toc");
    toc.append(el("p", "toc-h", "On this page"), toggle);
    const list = el("div", "toc-l");
    list.id = "post-toc";
    list.setAttribute("popover", "auto");
    for (const h of headings) {
      const a = el("a", "", h.text);
      a.href = `#posts/${encodeURIComponent(slug)}`;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        list.hidePopover?.();
        document.getElementById(h.id)?.scrollIntoView({ block: "start" });
      });
      list.append(a);
    }
    toc.append(list);
  } else {
    toc.hidden = true;
  }

  const shell = el("div", "shell");
  const main = el("div", "body");
  main.append(toc, doc);
  shell.append(sidebar(fakePage), main);

  view.textContent = "";
  view.append(shell);
  $("view").hidden = false;
  scrollTo(0, 0);
}
