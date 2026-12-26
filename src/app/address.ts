/**
 * Is the typed text a web address? Strict on purpose: a wrong "no" costs one search, a wrong "yes" opens
 * a dead or unknown site. So a bare name needs a common ending ("node.js" and "readme.md" stay searches).
 */
import { isHttpUrl } from "../shared/links";

const ENDINGS = new Set(
  (
    "com net org edu gov io in co dev app ai me to tv fm gg cc ly be is la ws st su pw pe " +
    "uk us eu de fr nl it es pt pl ch at se no fi dk cz gr hu ro ua ru tr il br ar mx ca au nz jp kr cn hk tw sg id th vn ph pk bd lk np ae sa za ng ke " +
    "info xyz moe site online tech wiki page pro club lol fun top art tools blog cloud space store link live world"
  ).split(" "),
);

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const LABEL = /^[\p{L}\p{M}\p{N}](?:[\p{L}\p{M}\p{N}-]*[\p{L}\p{M}\p{N}])?$/u;

/** The URL the text names, or null when it is something to search for. */
export function typedUrl(text: string): string | null {
  if (/\s/.test(text)) return null;
  if (/^https?:/i.test(text)) return isHttpUrl(text) ? parse(text) : null;
  // host[:port], then an optional path, query or fragment; no "@" (mail) and no other scheme
  const m = /^([^/?#:@]+)(?::(\d{1,5}))?([/?#].*)?$/.exec(text);
  if (!m) return null;
  const [, host = "", , rest] = m;
  const name = host.toLowerCase();
  if (name === "localhost" || IPV4.test(name)) return parse(`http://${text}`);
  const labels = name.split(".");
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l))) return null;
  const end = labels.at(-1)!;
  if (!/^\p{L}[\p{L}\p{M}\p{N}-]+$/u.test(end)) return null; // "3.14", "e.g"
  const sure = ENDINGS.has(end) || labels[0] === "www" || !!rest?.startsWith("/");
  return sure ? parse(`https://${text}`) : null;
}

function parse(url: string): string | null {
  try {
    return new URL(url).href;
  } catch {
    return null;
  }
}
