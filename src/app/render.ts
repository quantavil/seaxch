import { F_INDEX, F_STAR, F_TOP } from "../shared/types";
import { canon } from "../shared/links";
import { extraSvg, indexSvg, PIN_SVG, platformSvg, star5Svg, starSvg } from "../shared/svg";
import type { Row } from "./model";
import { el } from "./dom";
import { anchor } from "./nav";
import { isPinned } from "./pins";

/** Registrable-ish host: `fmy.github.io` -> `github.io`, `hub.com` stays. */
function shortHost(host: string): string {
  const p = host.split(".");
  // keep three labels under a two-letter country suffix with a generic second level (bbc.co.uk, not co.uk)
  const n = p.length > 2 && p.at(-1)!.length === 2 && /^(co|com|org|net|ac|gov|edu)$/.test(p.at(-2)!) ? 3 : 2;
  return p.length > n ? p.slice(-n).join(".") : host;
}

// static markup only; nothing from the dataset ever goes through innerHTML
function pinButton(url: string, name: string): HTMLButtonElement {
  const b = el("button", "pb");
  b.type = "button";
  b.dataset.u = url;
  b.dataset.n = name;
  b.dataset.k = canon(url);
  setPinned(b, isPinned(url));
  b.innerHTML = PIN_SVG;
  return b;
}

export function setPinned(b: HTMLElement, on: boolean): void {
  b.setAttribute("aria-pressed", String(on));
  b.setAttribute("aria-label", (on ? "Unpin " : "Pin ") + b.dataset.n);
  b.title = on ? "Remove from your sites" : "Keep on your home screen";
}

function badge(cls: string, title: string, svg: string): HTMLSpanElement {
  const s = el("span", cls);
  s.title = title;
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", title);
  s.innerHTML = svg;
  return s;
}

function renderSeg(seg: string): Node {
  const parts = seg.split(/\s*(?:,|\band\b)\s*/i).filter(Boolean);
  if (parts.length && parts.every((p) => platformSvg(p, 13) || /^web$/i.test(p)) && parts.some((p) => platformSvg(p, 13))) {
    const wrap = el("span", "plats");
    wrap.title = seg;
    wrap.setAttribute("aria-label", seg);
    for (const p of parts) {
      const svg = platformSvg(p, 13);
      if (svg) {
        const i = el("span", "plat");
        i.title = p;
        i.innerHTML = svg;
        wrap.append(i);
      } else {
        wrap.append(el("span", "plat-txt", p));
      }
    }
    return wrap;
  }
  return document.createTextNode(seg);
}

function extraAnchor(label: string, url: string): HTMLAnchorElement {
  const svg = extraSvg(label, url, 14);
  if (!svg) return anchor(url, "c", label);
  const a = anchor(url, "c c-ico");
  a.title = label;
  a.setAttribute("aria-label", label);
  a.innerHTML = svg;
  return a;
}

/**
 * The parts of a description ("Movies / TV / 4K"). A line naming several sites ("fast / CLI, Cloudflare /
 * GitHub - Speed Tests") leaves those names in the text, right beside the links that carry them: drop them.
 */
export function descParts(r: Pick<Row, "d" | "x">): string[] {
  if (!r.d) return [];
  const labels = new Set(r.x.map(([l]) => l.toLowerCase()));
  return r.d.split(/\s+\/\s+/).flatMap((part) => {
    const [head = "", ...rest] = part.split(" - ");
    const echo = head.split(/\s*(?:,|\bor\b)\s*/i).every((n) => labels.has(n.toLowerCase()) && !platformSvg(n, 13));
    if (!echo) return [part];
    return rest.length ? [rest.join(" - ")] : [];
  });
}

type RowOpts = {
  /** show where the link goes */
  host?: boolean;
  /** description parts (lower-cased) every row of the list shares, said once above it instead */
  omit?: ReadonlySet<string>;
};

/** One link: name, FMHY marker, what it is, its extra links, and the pin button. */
export function rowEl(r: Row, { host = false, omit }: RowOpts = {}): HTMLLIElement {
  const li = el("li", "r");
  const m = el("div", "m");

  const t = el("div", "t");
  const a = anchor(r.u, "n", r.n);
  a.dir = "auto";
  if (r.h) a.title = r.h;
  t.append(a);
  if (r.f & F_TOP) t.append(badge("s", "Top pick by FMHY", star5Svg(13)));
  else if (r.f & F_STAR) t.append(badge("s", "Starred by FMHY", starSvg(12)));
  if (r.f & F_INDEX) t.append(badge("idx", "Index / Directory", indexSvg(12)));
  m.append(t);

  const parts = descParts(r).filter((p) => !omit?.has(p.toLowerCase()));
  // a search hit with nothing to say says where FMHY lists it: same-named links are otherwise twins
  if (host && !parts.length && !r.a.length && !r.x.length) parts.push(r.sb || r.sc);
  if (parts.length || r.a.length || r.x.length) {
    const body = el("div", "body");
    if (parts.length) {
      const d = el("span", "d");
      d.dir = "auto";
      parts.forEach((p, i) => {
        if (i) d.append(el("span", "sep", " \u00b7 "));
        d.append(renderSeg(p));
      });
      body.append(d);
    }
    if (r.a.length || r.x.length) {
      const x = el("span", "x");
      for (const [l, u] of r.a) x.append(anchor(u, "c", "Mirror " + l));
      for (const [l, u] of r.x) x.append(extraAnchor(l, u));
      body.append(x);
    }
    m.append(body);
  }

  li.append(m);
  // touch devices get no tooltip and no status bubble, so the destination has to be visible
  if (host && r.h) li.append(el("span", "host", shortHost(r.h)));
  li.append(pinButton(r.u, r.n));
  return li;
}
