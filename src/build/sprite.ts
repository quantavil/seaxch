/**
 * The Twemoji icons the page uses, packed side by side into one SVG with a named <view> per icon, so
 * `<img src="emoji.<hash>.svg#ai">` costs one cached request for all of them and nothing in the bundles.
 */
import set from "@iconify-json/twemoji/icons.json";

const SIZE = 36;

export function renderSprite(icons: Readonly<Record<string, string>>): string {
  const all = set.icons as Record<string, { body: string } | undefined>;
  const parts = Object.entries(icons).map(([id, name], i) => {
    const icon = all[name];
    if (!icon) throw new Error(`emoji "${name}" is not in the Twemoji set`);
    const x = i * SIZE;
    return `<view id="${id}" viewBox="${x} 0 ${SIZE} ${SIZE}"/><svg x="${x}" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${icon.body}</svg>`;
  });
  // Outer dimensions match a single icon tile; browsers resolve the #fragment against each <view> box.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${parts.join("")}</svg>`;
}

export const EMOJI_LICENSE = "Twemoji graphics by Twitter, Inc and other contributors, licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/\n";
