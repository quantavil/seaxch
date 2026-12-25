/**
 * The few block shapes FMHY's posts use. Lines wrapped in the source belong to one paragraph or list item,
 * so they are joined here; inline marks are left for the renderer.
 */
export type Block =
  | { t: "p" | "li"; text: string }
  | { t: "h"; level: number; text: string }
  | { t: "hr" }
  | { t: "open"; kind: string }
  | { t: "close" };

export function blocks(md: string): Block[] {
  const out: Block[] = [];
  let open: { t: "p" | "li"; text: string } | undefined;
  let inCallout = false;
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    const callout = /^:::\s*(info|tip|warning|danger|note)\b/i.exec(line);
    const head = /^(#{1,3})\s+(.+)$/.exec(line);
    const item = /^[-*+]\s+(.+)$/.exec(line);
    let next: Block | undefined;
    if (callout) {
      inCallout = true;
      next = { t: "open", kind: callout[1]!.toLowerCase() };
    } else if (line === ":::" && inCallout) {
      inCallout = false;
      next = { t: "close" };
    } else if (/^(\*{3,}|-{3,}|_{3,})$/.test(line)) next = { t: "hr" };
    else if (head) next = { t: "h", level: head[1]!.length, text: head[2]! };
    else if (item) next = { t: "li", text: item[1]! };
    else if (line && open) {
      open.text += " " + line;
      continue;
    } else if (line) next = { t: "p", text: line };
    open = next?.t === "p" || next?.t === "li" ? next : undefined;
    if (next) out.push(next);
  }
  return out;
}

/**
 * Where a link in a post goes: FMHY's own pages (and the section named) and the posts we hold stay in
 * the app, anything else on the web goes there; "" for what is neither.
 */
export function postHref(raw: string, pages: ReadonlySet<string>, posts: ReadonlySet<string>): string {
  try {
    const u = new URL(raw, "https://fmhy.net/");
    if (u.hostname === "fmhy.net" || u.hostname === "www.fmhy.net") {
      const [seg = "", slug = ""] = u.pathname.split("/").filter(Boolean);
      if (pages.has(seg)) return u.hash.length > 1 ? `#${seg}?sec=${u.hash.slice(1)}` : `#${seg}`;
      if (seg === "posts" && (!slug || posts.has(slug))) return slug ? `#posts/${slug}` : "#posts";
    }
    return /^https?:$/.test(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}
