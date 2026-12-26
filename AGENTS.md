# AGENTS.md — Seaxch

Personal start page for the FMHY link directory. Static only, no framework, no accounts, no tracking.

## Commands

- `bun install` — Bun >= 1.4.2
- `bun run build [--offline] [--no-nsfw] [--docs DIR] [--out DIR]` — parse pages, bundle, write `dist/`, enforce budgets
- `bun run dev [port]` — serve `dist/` (`scripts/serve.ts`, default 8080)
- `bun test` — parser, search, updater, NSFW, build, navigation, pins, favicon, Recent/undo, post markdown, downloads
- `bunx tsc --noEmit` — typecheck
- `bun run docs` — download upstream pages to `.cache/docs`
- `bun run e2e` — Playwright (TypeScript, `e2e/smoke.ts`) browser suite against `dist/`: six viewports, search, category pages, the brand as the way home, pins, NSFW opt-in, offline, phone stability. Build first; it serves `dist/` itself. One-time browser: `bunx playwright install chromium`
- `bun run check:live` — parse today's upstream pages and compare with `test/baseline.json`
- `bunx knip` — unused files/exports/dependencies; keep it clean (also run `bunx tsc --noEmit --noUnusedLocals --noUnusedParameters`)

## Design rules (2026-12)

The owner picked these from mocks. Do not redesign without new mocks.

1. It reads like FMHY: FMHY's dark ground (and its light theme), Inter, bold names, 8px between lines. Each category has its own accent (`HUE` in `pages.ts`); elsewhere it is FMHY blue. A change of screen fades up; no element travels between screens (the owner said no). The Signage redesign and several boxy or column layouts were rejected.
2. One link is one line, written as FMHY writes it: `⭐ Name, 2 - tag / tag / link / logos`. No cards, rows or columns around links.
3. Home is a start page: big search box, your sites, Recent, then a grid of every category naming its first three sections.
4. A category page is FMHY's three columns: categories left, every link in the middle, "On this page" right. The header lines up with them as FMHY's does: brand over the sidebar, search starting over the lists. No folding, filters, per-line buttons or per-line site icons (the owner said no list-page features for now).
5. Search is FMHY's overlay: one card per list, breadcrumb heading, matched words marked, category chips, pager, key hints.

Tokens live at the top of `src/app/style.css`.

## Architecture

- `src/shared/parse.ts` — tolerant FMHY markdown parser; invariant: every `](http` lands in one stats bucket
- `src/shared/svg.ts` — single source of truth for all static SVG art (UI chrome, brand mark, engine & extra-link logos, category outline icons, and line markers); zero emoji in UI/markup. Brand marks: DDG needs `fill-rule="evenodd"`. Reddit dispatches to site-wide `reddit.com/search`
- `src/shared/pages.ts` — `PAGES`, FMHY's sidebar groups (`NAV`: home grid and page sidebar follow it), mirror bases (`RAW_BASE`, `JSDELIVR_BASE`), and accent hues (`HUE`). A new page goes in `PAGES`, `NAV`, `HUE`, and `src/shared/svg.ts` (`test/nav.test.ts` checks)
- `src/build/template.ts` — SSR shell (header with the search panel, shelf, Recent, category grid) + strict CSP
- Font: `@fontsource-variable/inter` (latin), copied by `build.ts` to `dist/ui.<hash>.woff2` with its licence; `@font-face` is prepended there, not in style.css. The per-category `[data-page]{--h:…}` rules are appended there too, from `HUE`
- `src/app/main.ts` — critical path ≤6KB gzip (prefs, shelf, Recent, `?q=`). Never import `svg.ts` from here: it drags every icon into `main.js`. `core.ts` (routing, events, boot) lazy-loads the dataset and views
- `src/app/model.ts` — `Row`, `Topic` (one FMHY heading with its links), `best()` (🌟, then ⭐, then FMHY order), `squash()` (how names are compared)
- `src/app/topics.ts` — heading search: light stemming, `SAME`/`RELATED` synonyms, `OPTIONAL` words that never veto, platform pages demoted unless asked. Tune with `test/topics.test.ts`
- `src/app/search.ts` — uFuzzy over every link. The haystack includes section and sub-section names (without them "Bitwarden" never matches "password manager")
- `src/app/yours.ts` — shelf + Recent matches; a `strong` one (name or host starts with the query) is preselected
- `src/app/results.ts` — the overlay. Card order: Your sites, Suggestions, the list holding a spelled-out name, up to 3 topic lists (whole, picks first), then lists of single hits. ↑↓ steps by card (by line in the two short cards), ←→ through a card's lines only while one is selected
- `src/app/section-view.ts` — page view: sidebar, every heading and line in FMHY's order, outline links with `aria-current` scroll marking (a column, or a popover when narrow), `?sec=` deep link: a heading id (`sec-N[-M]`, written with `replaceState`) or FMHY's anchor name. It is the only writer of `#view` (`mount`); `post-view.ts` mounts through it, so a re-route never rebuilds the screen under the reader
- `src/shared/markdown.ts` — the block shapes FMHY's posts use (wrapped lines joined) and where their links go
- `src/app/render.ts` — the one line, shared by page view and overlay. `descParts` drops site names a line's own links already carry
- `src/app/plate.ts` — icon plate for the shelf and the "Your sites" card only. Letter monogram underneath, DuckDuckGo icon on top; Settings → Site icons turns it off. CSP `img-src` to that host is the only third-party allowance

## Conventions

- The address picks the screen; a query only lays the overlay over it (`body.q`). Closing it leaves the screen and scroll as they were
- The search input never moves in the DOM: CSS turns `.panel` into the overlay around it (moving it would drop focus and IME composition)
- The gear and the brand clear a typed query, or the overlay would stay on top
- `favicon.ts` `NO_ICON`: hosts where DuckDuckGo answers with a placeholder keep the letter tile
- No `innerHTML` with dataset; static SVGs only via `src/shared/svg.ts`. No inline `style=""` (CSP)
- Enter: the selected line, else a typed web address (`address.ts`), else the first enabled web engine. The only automatic selection is a `strong` shelf/Recent match, and never for a typed address. An opened address goes to Recent and is never sent to the suggester. `address.ts` is strict: a bare name needs a common ending, so file names (`node.js`, `readme.md`) stay searches. Results render synchronously before Enter or arrows act (`flush`), so a fast typist never acts on the old query. External queries are never recorded in Recent
- External search dispatch: the web chips (only while there is a query) and Enter. Engines live in `src/shared/engines.ts`; suggestions are opt-in JSONP (Google, Yandex)
- Shelf: `prefs.own` false means "showing the starter set, nothing stored"; the first change copies the starters into pins so they never vanish. Pins are `[url, name]` in insertion order, drag (mouse or finger) to reorder only in edit mode, Escape leaves it; visited tiles never drag; clicks are not counted. `Alt+1..9` opens the nth tile. No on-tile numbering. Add tile always last, and it is the only way to add a site
- Links open in the same tab by default (it is a home page); Ctrl/⌘-click or the setting for new tabs. `ev: 2` in stored prefs marks a deliberate `newTab`
- Star icons mean FMHY picks only
- Removing a tile and clearing Recent offer Undo; it restores the old place and visit count
- Recent holds `http(s)` sites only, one per `canon(url)`; only `a.n` links and shelf tiles count, so prose links in posts carry no class
- "Picks only" says so under the page title and never filters Posts
- No back button: the brand is the way home (the owner's call). Escape still steps back
- Settings has no search box; `/` or Ctrl+K there goes home to it
- Autofocus the box only on home: on a page the arrows and space must scroll
- No `scroll-padding` on `html`: it stacks on the headings' `scroll-margin` and scrolls the page while typing in the sticky header
- Don't reuse the header's class names (`top`, `bar`) on other elements
- NSFW is opt-in but never invisible: the home grid lists it as "Off" when the build ships it; one tap turns it on and opens it; Settings turns it off
- No keyboard-shortcuts button or dialog (the overlay's key hints are FMHY's footer, asked for), no "Start from a need" pills (the owner rejected both)
- `main` uses `overflow-x:clip`, never `hidden` (hidden breaks `position:sticky`)
- Phones (≤639px): top-anchored mobile search — FMHY-style single-row sticky header on category pages, top bar on home, full-screen top-anchored search overlay with the box at the top and chips right below; shelf 4 per row
- "On this page" stays a column down to 1100px, so a browser with a side tab bar keeps it: under 1440px the columns and gutters tighten first. Below that it is a right-aligned button in its own bar, opening a native popover (positioned by hand: Firefox lacks anchor positioning); below 960px the sidebar is gone and home is the way between categories
- A popover owns Escape, and `route()` closes it so it never floats over the search
- Both themes are one set of `light-dark()` tokens; Settings forces one through `color-scheme`. Layout sizes are `--head`, `--sub`, `--side-w`, `--toc-w`, `--gutter`
- Accent: `[data-page]` swaps `--a` for the category's hue (body on a page, home cards, search cards). Its two lightness values keep text ≥4.5:1 on every ground; recheck contrast if they change
- A new screen fades up with a CSS animation under `body.moved` (set on the first screen change, so first paint is not delayed), never for reduced motion. Do not use view transitions: clicks and drags are swallowed while one runs, even with `pointer-events:none` on `::view-transition`
- `body.away` is any non-home screen, `body.paged` a category page
- `--mut` stays ≥4.5:1; touch targets 44px via the `pointer:coarse` block (headless browsers may report a coarse pointer: screenshot with Playwright, not agent-browser, to see the mouse layout)
- Counts are `en-US` (`fmtCount`) so server and client print the same
- The service worker is cache-first; `main.ts` reloads once on `controllerchange`, never while the box has text. The IndexedDB name `fmhy-home` is data, not branding
- Service worker precache stores `plain()` copies (a redirected response is refused for navigations)
- Budgets enforced by build: html+main.js ≤20KB gzip, main.js ≤6KB gzip
- Hosting: Cloudflare Pages static. No server code
