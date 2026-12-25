/**
 * One link as FMHY writes it, on one line:  ⭐ Name, 2 - tag / tag / Guide / [logos]
 * Page views and search cards share it. Nothing from the dataset ever goes through innerHTML.
 */
import { F_INDEX, F_STAR, F_TOP } from "../shared/types";
import { extraSvg } from "../shared/svg";
import type { Row } from "./model";
import { el } from "./dom";
import { anchor } from "./nav";

/** One Twemoji from the build's sprite: a page's icon or a line marker. */
export function emoji(id: string, size: number, label = ""): HTMLImageElement {
  const img = el("img", "em");
  img.src = `${__EMOJI__}#${id}`;
  img.width = img.height = size;
  img.alt = label;
  if (label) img.title = label;
  return img;
}

/** The words of a query, to highlight where they appear. */
export function termsRe(term: string): RegExp | undefined {
  const words = term.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return undefined;
  words.sort((a, b) => b.length - a.length);
  return new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
}

export const marked = (text: string, re?: RegExp): (Node | string)[] =>
  re ? text.split(re).map((part, i) => (i % 2 ? el("mark", "", part) : part)) : [text];

/**
 * The parts of a description ("Movies / TV / 4K"). A line naming several sites ("fast / CLI, Cloudflare /
 * GitHub - Speed Tests") leaves those names in the text, right beside the links that carry them: drop them.
 */
export function descParts(r: Pick<Row, "d" | "x">): string[] {
  if (!r.d) return [];
  const labels = new Set(r.x.map(([l]) => l.toLowerCase()));
  return r.d.split(/\s+\/\s+/).flatMap((part) => {
    const [head = "", ...rest] = part.split(" - ");
    // platform names are what the link runs on, even when an extra link is labelled the same
    const echo = head.split(/\s*(?:,|\bor\b)\s*/i).every((n) => labels.has(n.toLowerCase()) && !/^(windows|mac|macos|linux|android|ios)$/i.test(n));
    if (!echo) return [part];
    return rest.length ? [rest.join(" - ")] : [];
  });
}

/** An extra link: FMHY's logo where it has one, the label otherwise. */
function extra(label: string, url: string, re?: RegExp): HTMLAnchorElement {
  const svg = extraSvg(label, 16);
  const a = anchor(url, svg ? "c ico" : "c");
  if (svg) {
    a.title = label;
    a.setAttribute("aria-label", label);
    a.innerHTML = svg;
  } else a.append(...marked(label, re));
  return a;
}

export function lineEl(r: Row, re?: RegExp): HTMLLIElement {
  const li = el("li", "ln");
  if (r.f & F_TOP) li.append(emoji("top", 18, "Top pick by FMHY"));
  else if (r.f & F_STAR) li.append(emoji("star", 18, "Starred by FMHY"));
  if (r.f & F_INDEX) li.append(emoji("index", 18, "Index / Directory"));

  const name = anchor(r.u, "n");
  name.dir = "auto";
  if (r.h) name.title = r.h;
  name.append(...marked(r.n, re));
  li.append(name);
  for (const [label, url] of r.a) li.append(", ", anchor(url, "c", label));

  const bits = descParts(r).map((p) => marked(p, re));
  for (const [label, url] of r.x) {
    // "2", "3": more of the thing named just before
    const last = bits.at(-1);
    if (last && /^\d+$/.test(label)) last.push(", ", anchor(url, "c", label));
    else bits.push([extra(label, url, re)]);
  }
  bits.forEach((bit, i) => li.append(i ? " / " : " - ", ...bit));
  return li;
}
