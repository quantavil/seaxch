import { F_INDEX, F_STAR, F_TOP } from "../shared/types";
import { canon } from "../shared/links";
import { circleSvg, extraSvg, indexSvg, PIN_SVG, platformSvg, star5Svg, starSvg } from "../shared/svg";
import { GROUP_OF } from "../shared/groups";
import type { Row } from "./model";
import { el } from "./dom";
import { anchor } from "./nav";
import { isPinned } from "./pins";

/** Hue of the topic group a page belongs to (NSFW and unknown pages fall back to neutral amber). */
export const catHue = (k: string) => GROUP_OF[k]?.hue ?? 45;

/** Registrable-ish host: `fmy.github.io` -> `github.io`, `hub.com` stays. */
function shortHost(host: string): string {
  const p = host.split(".");
  // keep three labels under a two-letter country suffix with a generic second level (bbc.co.uk, not co.uk)
  const n = p.length > 2 && p.at(-1)!.length === 2 && /^(co|com|org|net|ac|gov|edu)$/.test(p.at(-2)!) ? 3 : 2;
  return p.length > n ? p.slice(-n).join(".") : host;
}

// static markup only; nothing from the dataset ever goes through innerHTML
function pinButton(url: string, name: string, svg = PIN_SVG, cls = ""): HTMLButtonElement {
  const b = el("button", cls ? `pb ${cls}` : "pb");
  b.type = "button";
  b.dataset.u = url;
  b.dataset.n = name;
  b.dataset.k = canon(url);
  setPinned(b, isPinned(url));
  b.innerHTML = svg;
  return b;
}

export function setPinned(b: HTMLElement, on: boolean): void {
  b.setAttribute("aria-pressed", String(on));
  b.setAttribute("aria-label", (on ? "Unpin " : "Pin ") + b.dataset.n);
  b.title = on ? "Unpin" : "Pin to start page";
}

function badge(cls: string, title: string, svg: string): HTMLSpanElement {
  const s = el("span", cls);
  s.title = title;
  s.setAttribute("aria-hidden", "true");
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

function appendDesc(target: HTMLElement, desc: string, sep: string): void {
  const segs = desc.split(/\s+\/\s+/);
  segs.forEach((seg, i) => {
    if (i > 0) target.append(el("span", "sep", sep));
    target.append(renderSeg(seg));
  });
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

export function rowEl(r: Row, line = false): HTMLLIElement {
  const li = el("li", line ? "r line" : "r");
  // the row's left bar takes its page group's colour (set through the CSSOM: the CSP blocks style="")
  li.style.setProperty("--h", String(catHue(r.pk)));

  const m = el("div", "m");
  const a = anchor(r.u, "n", r.n);
  a.dir = "auto";
  if (r.h) a.title = r.h;

  if (line) {
    const pb =
      r.f & F_TOP
        ? pinButton(r.u, r.n, star5Svg(14), "pb-line pb-star")
        : r.f & F_STAR
          ? pinButton(r.u, r.n, starSvg(14), "pb-line pb-star")
          : r.f & F_INDEX
            ? pinButton(r.u, r.n, indexSvg(14), "pb-line pb-idx")
            : pinButton(r.u, r.n, circleSvg(14), "pb-line pb-dot");
    m.append(pb);

    const body = el("span", "line-body");
    if ((r.f & (F_STAR | F_TOP)) && (r.f & F_INDEX)) body.append(badge("idx", "Index / Directory", indexSvg(12)), " ");
    body.append(a);
    if (r.d) {
      const d = el("span", "d");
      d.dir = "auto";
      d.append(el("span", "sep", " \u2013 "));
      appendDesc(d, r.d, " / ");
      body.append(d);
    }
    if (r.a.length || r.x.length) {
      const x = el("span", "x");
      for (const [l, u] of r.a) {
        x.append(el("span", "sep", " / "), anchor(u, "c", "Mirror " + l));
      }
      for (const [l, u] of r.x) {
        x.append(el("span", "sep", " / "), extraAnchor(l, u));
      }
      body.append(x);
    }
    m.append(body);
    li.append(m);
    return li;
  }

  const t = el("div", "t");
  t.append(a);
  if (r.f & F_TOP) t.append(badge("s", "Top pick by FMHY", star5Svg(12)));
  else if (r.f & F_STAR) t.append(badge("s", "Starred by FMHY", starSvg(12)));
  if (r.f & F_INDEX) t.append(badge("idx", "Index / Directory", indexSvg(12)));
  // touch devices get no tooltip and no browser status bubble, so the destination
  // has to be visible; margin-left:auto pins it to the right of the title row
  if (r.h) t.append(el("span", "host", shortHost(r.h)));
  m.append(t);

  if (r.d) {
    const d = el("p", "d");
    d.dir = "auto";
    appendDesc(d, r.d, " \u00b7 ");
    m.append(d);
  }

  if (r.a.length || r.x.length) {
    const x = el("div", "x");
    for (const [l, u] of r.a) x.append(anchor(u, "c", "Mirror " + l));
    for (const [l, u] of r.x) x.append(extraAnchor(l, u));
    m.append(x);
  }

  li.append(m, pinButton(r.u, r.n));
  return li;
}
