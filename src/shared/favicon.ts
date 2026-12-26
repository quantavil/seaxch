/**
 * Site icons for the home screen only (shelf pins and the "Your sites" card). A result row can carry several
 * links (main, mirror, subreddit), so one icon on it would misrepresent it; a pin or a recent
 * is a single destination. This is the one third-party host the page talks to, and it only
 * ever sees the hostname of a site the reader pinned or opened. Turn off in Settings.
 */
export const FAVICON_HOST = "https://icons.duckduckgo.com";

/** DuckDuckGo has no icon for these and answers with a grey arrow that loads like a real one: keep the letter tile. */
const NO_ICON = new Set(["1337x.to"]);

/** The reader's own network (bare names, IP addresses, local endings): its names are nobody else's business. */
const PRIVATE = /^[^.]+$|^[\d.]+$|^\[|\.(?:local|localhost|lan|internal|home\.arpa)$/;

export function faviconUrl(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    return /^https?:$/.test(u.protocol) && host && !PRIVATE.test(host) && !NO_ICON.has(host) ? `${FAVICON_HOST}/ip3/${host}.ico` : "";
  } catch {
    return "";
  }
}
