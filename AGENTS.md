# AGENTS.md — Seaxch

Personal start page for the FMHY link directory. Static only, no framework, no accounts, no tracking.

## Commands

- `bun install` — Bun >= 1.4.2
- `bun run build [--offline] [--no-nsfw] [--docs DIR] [--out DIR]` — parse pages, bundle, write `dist/`, enforce budgets
- `bun run dev [port]` — serve `dist/` (`scripts/serve.ts`, default 8080)
- `bun test` — parser, search, updater, NSFW, build, groups, pins, favicon
- `bunx tsc --noEmit` — typecheck
- `bun run docs` — download upstream pages to `.cache/docs`
- `bun run e2e` — Playwright (TypeScript, `e2e/smoke.ts`) browser suite against `dist/`: five viewports, search, section view, Back, pins, NSFW opt-in, offline, phone stability. Build first; it serves `dist/` itself. One-time browser: `bunx playwright install chromium`
- `bunx knip` — unused files/exports/dependencies; keep it clean (also run `bunx tsc --noEmit --noUnusedLocals --noUnusedParameters`)

## Design rules ("Signage", 2026-12)

1. A library with good signs: each of the 8 groups owns one hue and one glyph, which follow it from the home column to the answer card to the page header. Colour marks, it never fills a card.
2. Home shows real destinations (three named sites under each page), not only category names.
3. Orange means "act here" or "selected", nothing else. Surfaces separate by fill, never by shadow.
4. Yours first: the reader's shelf and Recent outrank the directory in search and on the home screen.
5. Answer, do not list: a job ("password manager") gets FMHY's own list for it as the one filled card; long lists fold to 5.

Tokens live at the top of `src/app/style.css`; `[data-i="0..7"]` sets a group's hue `--c`.

## Architecture

- `src/shared/parse.ts` — tolerant FMHY markdown parser; invariant: every `](http` lands in one stats bucket
- `src/shared/svg.ts` — central static SVG art; no emoji anywhere in `src/`. Brand marks: DDG needs `fill-rule="evenodd"`. Reddit dispatches to site-wide `reddit.com/search`
- `src/build/template.ts` — SSR shell (header, shelf, Recent, library with home picks) + strict CSP
- `src/shared/featured.ts` — the three sites named under each page on home; a name upstream drops is filled from `best()` at build
- `src/shared/groups.ts` — `GROUPS` order is the hue and glyph order (`GROUP_ART` in `svg.ts`, `[data-i]` in CSS): change them together
- Font: `@fontsource-variable/schibsted-grotesk` (latin), copied by `build.ts` to `dist/ui.<hash>.woff2` with its licence; `@font-face` is prepended there, not in style.css
- `src/app/main.ts` — critical path ≤6KB gzip (prefs, shelf, Recent, `?q=`). Never import `svg.ts` or `groups.ts` from here: either drags every icon / group into `main.js`. `core.ts` (routing, events, boot) lazy-loads the dataset and views
- `src/app/model.ts` — `Row`, `Topic` (one FMHY heading with its links), `best()` (🌟, then ⭐, then FMHY order)
- `src/app/topics.ts` — heading search: light stemming, `SAME`/`RELATED` synonyms, `OPTIONAL` words that never veto, platform pages demoted unless asked. Tune with `test/topics.test.ts`
- `src/app/search.ts` — uFuzzy over every link. The haystack includes section and sub-section names (without them "Bitwarden" never matches "password manager")
- `src/app/yours.ts` — shelf + Recent matches; a `strong` one (name or host starts with the query) is preselected
- `src/app/results.ts` — list order: Your sites, Best match (exact pick name), up to 3 topics (heading row + 3 picks), then links
- `src/app/section-view.ts` — page view: one short list per heading, "N more", page filter, section rail/strip, `?sec=sec-N[-M]` deep link. Words shared by every row of a list are said once ("All: Movies · TV")
- `src/app/render.ts` — the one link row (results and page view). `descParts` drops site names a row's own links already carry
- `src/app/plate.ts` — icon plate for shelf, Recent and "Your sites" rows only. Letter monogram underneath, DuckDuckGo icon on top; Settings → Site icons turns it off. CSP `img-src` to that host is the only third-party allowance

## Conventions

- Home picks are server-rendered anchors: `main.ts` gives them the new-tab setting and records them in Recent. On touch they are preview text and the whole entry opens the page
- The gear and the brand clear a typed query, or the results would win the route
- `favicon.ts` `NO_ICON`: hosts where DuckDuckGo answers with a placeholder keep the letter tile
- No `innerHTML` with dataset; static SVGs only via `src/shared/svg.ts`. No inline `style=""` (CSP)
- Enter: the selected row, else the first enabled web engine. The only automatic selection is a `strong` shelf/Recent match. Results render synchronously before Enter or arrows act (`flush`), so a fast typist never acts on the old query. External queries are never recorded in Recent
- External search dispatch: the web chips (only while there is a query) and Enter. Engines live in `src/shared/engines.ts`; suggestions are opt-in JSONP (Google, Yandex)
- Shelf: `prefs.own` false means "showing the starter set, nothing stored"; the first change copies the 10 starters into pins so they never vanish. Pins keep insertion order, drag to reorder only in edit mode, never click-ranked. `Alt+1..9` opens the nth tile. No on-tile numbering. Add tile always last
- Links open in the same tab by default (it is a home page); Ctrl/⌘-click or the setting for new tabs. `ev: 2` in stored prefs marks a deliberate `newTab`
- The star shapes mean FMHY picks only; "keep on home screen" is a bookmark ribbon
- Back: one icon-only `#hdr-back` beside the brand, on page view and settings. No labels, no in-page back buttons
- NSFW is opt-in but never invisible: the library lists "NSFW · Off" when the build ships it; one tap turns it on and opens it; Settings turns it off
- No keyboard-shortcuts button or dialog, no "Start from a need" pills (the owner rejected both)
- `main` uses `overflow-x:clip`, never `hidden` (hidden breaks `position:sticky`)
- Phones (≤639px): search box docked at the bottom with `interactive-widget=resizes-content`; shelf 5 per row
- Light `--mut` stays ≥4.5:1; touch targets 44px via the `pointer:coarse` block
- Counts are `en-US` (`fmtCount`) so server and client print the same
- The service worker is cache-first; `main.ts` reloads once on `controllerchange`, never while the box has text. The IndexedDB name `fmhy-home` is data, not branding
- Service worker precache stores `plain()` copies (a redirected response is refused for navigations)
- Budgets enforced by build: html+main.js ≤20KB gzip, main.js ≤6KB gzip
- Hosting: Cloudflare Pages static. No server code
