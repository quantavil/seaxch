/** The first-run shelf and the letter tile. Both are in main.js, so this file stays small. */

/**
 * Shown on a fresh device so the shelf is never empty. They stay out of localStorage until the reader
 * first changes the shelf, and then they become ordinary pins (see pins.ts).
 */
export const STARTER: readonly { n: string; u: string }[] = [
  { n: "Quantavil", u: "https://quantavil.pages.dev/" },
];

/** Initial for a monogram tile: first letter/digit of the name, uppercased. */
export const monogram = (name: string): string => {
  const m = name.match(/[\p{L}\p{N}]/u);
  return m ? m[0].toUpperCase() : "•";
};
