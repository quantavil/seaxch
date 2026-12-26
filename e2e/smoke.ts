/**
 * Browser smoke tests: `bun run e2e` (build first: `bun run build --offline`).
 * Serves dist/ itself on a free port unless a base URL is passed; Chromium comes from `bunx playwright install chromium`.
 * Covers layouts and overflow at five sizes, search (your sites, topics, links), keyboard, page view, Back, pins, `?q=`,
 * NSFW opt-in, offline reload and view stability.
 */
import { chromium, type Page } from "playwright";

const arg = process.argv[2];
const port = 8190 + Math.floor(Math.random() * 500);
const server = arg ? null : Bun.spawn(["bun", "scripts/serve.ts", String(port)], { stdout: "ignore", stderr: "ignore" });
const BASE = arg ?? `http://localhost:${port}/`;
if (server) for (let i = 0; i < 50 && !(await fetch(BASE).then((r) => r.ok, () => false)); i++) await Bun.sleep(100);

let fails = 0;
function check(name: string, ok: boolean, extra: unknown = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  [${JSON.stringify(extra)}]`}`);
  if (!ok) fails++;
}
const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const SIZES = [
  ["mobile", 360, 800, true],
  ["tablet-p", 768, 1024, true],
  ["tablet-l", 1024, 768, true],
  ["laptop-side-tabs", 1270, 800, false],
  ["laptop", 1366, 768, false],
  ["desktop", 1920, 1080, false],
] as const;

const browser = await chromium.launch();
try {
  // ---------- layouts + overflow ----------
  for (const [name, w, h, touch] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    // the only third-party host: stubbed, so a site it has no icon for cannot fail the run
    await ctx.route("https://icons.duckduckgo.com/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>' }));
    const pg = await ctx.newPage();
    const errs: string[] = [];
    pg.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errs.push(m.text()); });
    pg.on("pageerror", (e) => errs.push(String(e)));
    await pg.goto(BASE);
    await pg.waitForSelector("#cats .cat");
    await pg.waitForTimeout(800);
    check(`${name}: layout viewport is the device width`, (await pg.evaluate(() => innerWidth)) === w);
    check(`${name}: no horizontal overflow`, await noOverflow(pg));
    check(`${name}: no console errors/warnings`, errs.length === 0, errs);
    const focused = await pg.evaluate(() => document.activeElement?.id);
    check(`${name}: search autofocus only with a mouse`, (focused === "q") === !touch, focused);
    const box = (await pg.locator(".bar").boundingBox())!;
    if (w < 640) {
      check(`${name}: search bar anchored at the top`, box.y >= 0 && box.y < 160, box);
      const lefts = await pg.evaluate(() => new Set([...document.querySelectorAll(".cat")].map((g) => Math.round(g.getBoundingClientRect().x))).size);
      check(`${name}: categories stack`, lefts === 1, lefts);
    } else {
      check(`${name}: search box leads the home screen`, box.y < 260, box);
      check(`${name}: search bar is centred`, Math.abs(box.x + box.width / 2 - (await pg.evaluate(() => { const r = document.querySelector("main")!.getBoundingClientRect(); return r.x + r.width / 2; }))) < 3, box);
    }
    if (touch) check(`${name}: category links are tap-sized`, (await pg.locator(".cat").first().boundingBox())!.height >= 43.5);
    check(`${name}: category icons load`, await pg.evaluate(() => [...document.querySelectorAll<HTMLImageElement>(".cat img")].every((i) => i.complete && i.naturalWidth > 0)));
    await pg.locator("#q").click();
    await pg.keyboard.type("anime", { delay: 15 });
    await pg.waitForTimeout(400);
    check(`${name}: results shown`, (await pg.locator("#list .ln").count()) > 5);
    if (w < 640) {
      const field = (await pg.locator("#panel .field").boundingBox())!;
      check(`${name}: overlay input stays at the top`, field.y >= 0 && field.y < 120, field);
    }
    check(`${name}: no overflow with results`, await noOverflow(pg));
    const panel = (await pg.locator("#panel").boundingBox())!;
    check(`${name}: the overlay fits the screen`, panel.y >= 0 && panel.y + panel.height <= h + 1 && panel.x >= 0 && panel.x + panel.width <= w + 1, panel);
    // a category page at this size
    await pg.fill("#q", "");
    await pg.waitForTimeout(200);
    await pg.goto(`${BASE}#ai`);
    await pg.waitForSelector("#view .doc h2");
    check(`${name}: category page does not overflow`, await noOverflow(pg));
    check(`${name}: categories are on the left only when there is room`, (await pg.locator("#view .side").isVisible()) === w >= 960);
    const doc = (await pg.locator("#view .doc").boundingBox())!;
    const toc = (await pg.locator("#view .toc").boundingBox())!;
    check(`${name}: "On this page" is right of the lists, or folded above them`, w >= 1100 ? toc.x > doc.x + doc.width : toc.y < doc.y && !(await pg.locator(".toc-l").isVisible()), { doc, toc });
    if (w >= 960) {
      const field = (await pg.locator("#bar .field").boundingBox())!;
      const side = (await pg.locator("#view .side").boundingBox())!;
      check(`${name}: the search box starts where the lists' column does`, Math.abs(field.x - (side.width + (w < 1440 ? 20 : 32))) < 2, { field, side });
    }
    if (w < 1100) {
      const button = (await pg.locator("#view .toc-t").boundingBox())!;
      const gap = toc.x + toc.width - (button.x + button.width);
      check(`${name}: "On this page" sits at the right`, Math.abs(gap - (w < 640 ? 16 : 20)) < 3, { toc, button });
      await pg.click("#view .toc-t");
      const menu = (await pg.locator("#toc").boundingBox())!;
      check(`${name}: the outline drops down inside the screen`, menu.y > button.y && menu.x >= 0 && menu.x + menu.width <= w && menu.y + menu.height <= h, menu);
      await pg.keyboard.press("Escape");
      check(`${name}: Escape closes the outline and stays on the page`, !(await pg.locator("#toc").isVisible()) && (await pg.evaluate(() => location.hash)) === "#ai");
    }
    check(`${name}: category page has no console errors`, errs.length === 0, errs);
    await ctx.close();
  }

  // ---------- behaviour (desktop) ----------
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const pg = await ctx.newPage();
  // window.open is recorded, never performed: the test must not navigate to a real search engine
  // most of this run opens links in new tabs so that nothing navigates away; the same-tab default is checked on its own
  await pg.addInitScript(() => {
    if (!localStorage.getItem("fh1")) localStorage.setItem("fh1", '{"newTab":1,"ev":2}');
    (window as any).__opened = [];
    window.open = ((u: string) => ((window as any).__opened.push(String(u)), null)) as typeof window.open;
  });
  const opened = () => pg.evaluate(() => (window as any).__opened as string[]);
  await pg.goto(BASE);
  await pg.waitForSelector("#cats .cat");
  await pg.waitForTimeout(800);
  check("dock: Google is the first chip", (await pg.locator(".dock-chip").first().getAttribute("data-key")) === "g");

  await pg.fill("#q", "libgen");
  await pg.waitForTimeout(300);
  check("search: Library Genesis found", /libgen|library genesis/i.test(await pg.innerText("#list")));
  // Enter searches the web with the first engine; nothing is pre-selected, no "Top hit"
  check("search: no line is pre-selected", (await pg.locator("#list .ln.on").count()) === 0);
  check("search: the typed word is marked", /libgen/i.test((await pg.locator("#list mark").first().innerText())));
  check("search: the status line says what Enter does", /Enter searches Google/.test(await pg.innerText("#st")));
  await pg.keyboard.press("Enter");
  check("search: Enter on typed text searches Google", (await opened()).at(-1) === "https://www.google.com/search?q=libgen", await opened());
  check("search: an external query is never recorded in Recent", !(await pg.evaluate(() => localStorage.getItem("fh1") ?? "")).includes("google.com"));
  await pg.fill("#q", "bitwarden");
  await pg.waitForTimeout(300);
  await pg.keyboard.press("ArrowDown");
  check("search: ArrowDown selects the first card", (await pg.locator("#list .ln.on").count()) === 1 && (await pg.locator("#list .card.on").count()) === 1);
  const hitUrl = await pg.locator("#list .ln.on a.n").getAttribute("href");
  await pg.keyboard.press("Enter");
  check("search: Enter on a selected hit opens it", (await opened()).at(-1) === hitUrl, await opened());
  await pg.keyboard.press("ArrowUp");
  check("search: ArrowUp from the first card returns to the typed text", (await pg.locator("#list .ln.on").count()) === 0);
  await pg.fill("#q", "zzqxjw");
  await pg.waitForTimeout(300);
  check("search: no match says so (the chips and Enter are the way out)", (await pg.locator("#list .ln").count()) === 0 && /Nothing in FMHY matches/.test(await pg.innerText("#empty")));
  await pg.fill("#q", "example.org/typed");
  await pg.keyboard.press("Enter"); // before the debounce has run
  check("address: Enter opens a typed address", (await opened()).at(-1) === "https://example.org/typed", await opened());
  await pg.waitForTimeout(300);
  check("address: the status line says it opens", /Enter opens example\.org\/typed/.test(await pg.innerText("#st")), await pg.innerText("#st"));

  // the overlay: category chips, several cards, stepping through one card's lines
  await pg.fill("#q", "torrent");
  await pg.waitForTimeout(300);
  check("overlay: cards are headed by where FMHY keeps them", (await pg.locator("#list .card .crumb .pg").count()) > 3);
  const chip = pg.locator("#fchips .fchip").first();
  const chipName = (await chip.innerText()).replace(/\s*\d+$/, "").trim();
  await chip.click();
  const shownPages = await pg.locator("#list .card .crumb .pg").allInnerTexts();
  check("overlay: a category chip keeps only that category", shownPages.length > 0 && shownPages.every((t) => t === chipName), { chipName, shownPages });
  check("overlay: the cursor stays in the box", (await pg.evaluate(() => document.activeElement?.id)) === "q");
  await chip.click();
  await pg.keyboard.press("ArrowDown");
  const firstLine = await pg.locator("#list .ln.on a.n").getAttribute("href");
  await pg.keyboard.press("ArrowRight");
  check("overlay: → steps to the card's next line", (await pg.locator("#list .ln.on a.n").getAttribute("href")) !== firstLine && /^2\//.test(await pg.locator("#list .card.on .at").innerText()));
  await pg.keyboard.press("ArrowLeft");
  check("overlay: ← steps back", (await pg.locator("#list .ln.on a.n").getAttribute("href")) === firstLine);
  await pg.click("#detail");
  check("overlay: compact view shows headings only", (await pg.locator("#list .card:not(.flat) .ln").count()) === 0 && (await pg.locator("#list .card .num").count()) > 3);
  await pg.click("#detail");
  check("overlay: detailed view brings the lines back", (await pg.locator("#list .card:not(.flat) .ln").count()) > 3);
  await pg.mouse.click(8, 400);
  check("overlay: a click beside it closes it", (await pg.inputValue("#q")) === "" && !(await pg.locator("#list").isVisible()));

  await pg.fill("#q", "libgen");
  await pg.waitForTimeout(300);
  await pg.keyboard.press("Escape");
  await pg.waitForTimeout(200);
  check("Escape clears the query and returns home", (await pg.inputValue("#q")) === "" && (await pg.isVisible("#home")));

  // topics answer a job with FMHY's own list
  await pg.fill("#q", "password manager");
  await pg.waitForTimeout(300);
  check("topic: the list is named", /Password Managers/.test(await pg.locator("#list .card .crumb").first().innerText()));
  check("topic: its picks are right there", /Bitwarden/.test(await pg.locator("#list .card").first().innerText()));
  await pg.locator("#list .card .crumb").first().click();
  await pg.waitForSelector("#view h1");
  await pg.waitForTimeout(200);
  check("topic: the card heading opens that list on its page", /^#internet-tools\?sec=sec-/.test(await pg.evaluate(() => location.hash)) && (await pg.inputValue("#q")) === "");
  const id = await pg.evaluate(() => location.hash.split("sec=")[1]!);
  const headTop = await pg.locator(`#${id}`).evaluate((e) => e.getBoundingClientRect().top);
  check("topic: the list arrives under the header", headTop >= 50 && headTop < 300, headTop);

  // page view: every link, FMHY's columns, an outline that follows
  await pg.goto(`${BASE}#video`);
  await pg.reload();
  await pg.waitForSelector("#view .doc ul");
  await pg.waitForTimeout(300);
  check("page: a page opened directly leaves the keys to scrolling", (await pg.evaluate(() => document.activeElement?.id)) !== "q");
  const linesCount = await pg.evaluate(() => document.querySelectorAll("#view .doc .ln").length);
  check("page: every link is on the page, none folded away", linesCount > 500, linesCount);
  check("page: the current category is marked in the pane", /Movies/.test(await pg.locator("#view .side [aria-current]").innerText()));
  const entry = pg.locator("#view .toc-l a").nth(5);
  await entry.click();
  await pg.waitForTimeout(300);
  check("page: an outline entry jumps there and names it in the address", /^#video\?sec=sec-/.test(await pg.evaluate(() => location.hash)) && (await entry.getAttribute("aria-current")) === "location", await entry.getAttribute("aria-current"));
  const at = await pg.evaluate(() => scrollY);
  await pg.fill("#q", "vlc");
  await pg.waitForTimeout(300);
  check("page: searching lays over the page", (await pg.locator("#panel .card").count()) > 0 && (await pg.locator("#view").isVisible()));
  await pg.keyboard.press("Escape");
  await pg.waitForTimeout(200);
  check("page: closing the search leaves you where you were", (await pg.evaluate(() => scrollY)) === at, { at });
  await pg.goto(`${BASE}#`);

  // your own sites win Enter
  await pg.fill("#q", "qua");
  await pg.waitForTimeout(300);
  check("yours: the shelf site is selected", /Quantavil/.test(await pg.innerText("#list .ln.on")) && /Enter opens Quantavil/.test(await pg.innerText("#st")));
  await pg.keyboard.press("Enter");
  check("yours: Enter opens it", (await opened()).at(-1) === "https://quantavil.pages.dev/", await opened());
  await pg.fill("#q", "");
  await pg.fill("#q", "quant");
  await pg.keyboard.press("Enter"); // before the debounce has run
  check("yours: Enter right after typing still goes to the site", (await opened()).at(-1) === "https://quantavil.pages.dev/", await opened());
  await pg.fill("#q", "");
  await pg.waitForTimeout(200);

  // `/` and Escape from anywhere
  await pg.locator("#btn-settings").focus();
  await pg.keyboard.press("/");
  check("keys: / puts the cursor in the box", (await pg.evaluate(() => document.activeElement?.id)) === "q");
  await pg.click("#btn-settings");
  await pg.waitForSelector(".settings-view h1");
  check("header: the gear opens Settings", await pg.isVisible("#settings-view"));
  check("settings: no search box", !(await pg.isVisible("#q")));
  await pg.keyboard.press("/");
  check("settings: / goes home to the search box", (await pg.isVisible("#home")) && (await pg.evaluate(() => document.activeElement?.id)) === "q");
  await pg.click("#btn-settings");
  await pg.waitForSelector(".settings-view h1");
  await pg.click(".brand");
  await pg.waitForTimeout(300);
  check("header: the brand goes home", await pg.isVisible("#home"));

  // a link opened from a page counts as opened
  await pg.goto(`${BASE}#ai`);
  await pg.waitForSelector("#view .doc .ln a.n");
  const pick = pg.locator("#view .doc .ln a.n").first();
  const picked = (await pick.innerText()).trim();
  await pg.route("**/*", (route) => (route.request().url().startsWith(BASE) ? route.fallback() : route.fulfill({ contentType: "text/html", body: "stub" })));
  await pg.context().route("https://chat.deepseek.com/**", (route) => route.fulfill({ contentType: "text/html", body: "stub" }));
  await pick.click();
  await pg.waitForTimeout(300);
  await pg.goto(BASE);
  await pg.waitForSelector("#pins .pin-wrap.visited .pin");
  check("home: a link opened from a page lands in Recent", (await pg.innerText("#pins")).includes(picked), await pg.innerText("#pins"));
  await pg.unroute("**/*");
  for (const p of pg.context().pages()) if (p !== pg) await p.close();

  // section view, the brand as the way home, scroll memory
  await pg.evaluate(() => scrollTo(0, 120));
  await pg.click("#t-ai");
  await pg.waitForSelector("#view h1");
  check("section: hash routing", (await pg.evaluate(() => location.hash)) === "#ai" && /Artificial/.test(await pg.innerText("#view h1")));
  check("section: lines listed", (await pg.locator("#view .ln").count()) > 3);
  await pg.click(".brand");
  await pg.waitForTimeout(300);
  check("section: the brand leads home", (await pg.isVisible("#home")) && !(await pg.isVisible("#view")));
  check("section: home scroll position is restored", Math.abs((await pg.evaluate(() => scrollY)) - 120) < 4, await pg.evaluate(() => scrollY));

  // pinning
  const tiles = () => pg.locator("#pins .pin-wrap:not(.visited) a.pin").count();
  const starters = await tiles();
  await pg.click("#pins .add");
  await pg.locator(".bm input").first().fill("ublockorigin.com");
  await pg.locator(".bm input").nth(1).fill("uBlock");
  await pg.click(".bm-save");
  check("pin: added after the starter sites, which stay", (await tiles()) === starters + 1);
  await pg.reload();
  await pg.waitForSelector("#pins .pin-wrap:not(.visited) a.pin");
  const mine = pg.locator("#pins .pin-wrap:not(.visited) a.pin").last();
  check("pin: survives reload", /^ublock/i.test(await mine.locator(".lb").innerText()));
  await pg.click("#edit");
  await pg.locator("#pins .pin-wrap:not(.visited) .rm").last().click();
  check("pin: removable in edit mode", (await tiles()) === starters);
  await pg.click("#edit");

  // NSFW: always listed, off until one tap
  const nsfw = pg.locator("#t-nsfw");
  check("nsfw: card is listed on home while off", (await nsfw.isVisible()) && /Off/.test(await nsfw.innerText()));
  check("nsfw: off row leaks no adult site names", !/HQPorner/i.test(await nsfw.innerText()));
  check("nsfw: off row leaks no names in the page source either", !/HQPorner/i.test(await (await pg.request.get(pg.url().split("#")[0]!)).text()));
  await pg.fill("#q", "hqporner");
  await pg.waitForTimeout(300);
  check("nsfw: search finds nothing adult while off", (await pg.locator("#list .ln:not(.sg)").count()) === 0);
  await pg.fill("#q", "");
  await nsfw.click();
  await pg.waitForSelector("#view h1");
  check("nsfw: one tap turns it on and opens the section", (await pg.evaluate(() => location.hash)) === "#nsfw" && (await pg.locator("#view .ln").count()) > 10);
  await pg.goto(BASE);
  await pg.reload();
  await pg.waitForSelector("#cats .cat");
  await pg.waitForTimeout(800);
  check("nsfw: stays on after reload", !/Off/.test(await pg.locator("#t-nsfw").innerText()));
  await pg.goto(`${BASE}#settings`);
  await pg.locator('input[aria-label="Show NSFW content"]').uncheck();
  await pg.goto(`${BASE}#`);
  await pg.waitForTimeout(400);
  check("nsfw: turning it off in Settings puts the row back to Off", /Off/.test(await pg.locator("#t-nsfw").innerText()));

  // settings: engines reorder by dragging (no arrow buttons) or with the keys on the grip
  await pg.goto(`${BASE}#settings`);
  await pg.waitForSelector(".engine-sort-item");
  const order = () => pg.$$eval(".engine-sort-item", (rows) => rows.map((r) => (r as HTMLElement).dataset.key));
  const stored = async () => JSON.parse((await pg.evaluate(() => localStorage.getItem("fh1")))!).engines as string[];
  check("settings: no up/down arrow buttons", (await pg.locator(".btn-arrow").count()) === 0);
  check("settings: Google is first", (await order())[0] === "g", await order());
  await pg.locator('.engine-sort-item[data-key="y"]').evaluate((e) => e.scrollIntoView({ block: "center" }));
  const grip = (await pg.locator('.engine-sort-item[data-key="g"] .engine-drag-handle').boundingBox())!;
  const target = (await pg.locator('.engine-sort-item[data-key="y"]').boundingBox())!;
  await pg.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await pg.mouse.down();
  await pg.mouse.move(grip.x + 4, grip.y + 20, { steps: 4 });
  await pg.mouse.move(grip.x + 4, target.y + target.height - 6, { steps: 8 });
  await pg.mouse.up();
  check("settings: dragging a row reorders the list", (await order()).slice(0, 2).join() === "y,g", await order());
  check("settings: the order is saved", (await stored()).slice(0, 2).join() === "y,g", await stored());
  check("settings: the dock follows", (await pg.$$eval(".dock-chip", (c) => (c[0] as HTMLElement).dataset.key)) === "y");
  await pg.locator('.engine-sort-item[data-key="g"] .engine-drag-handle').focus();
  await pg.keyboard.press("ArrowUp");
  check("settings: arrow keys on the grip reorder too", (await stored()).slice(0, 2).join() === "g,y", await stored());
  check("settings: the grip keeps focus", await pg.evaluate(() => document.activeElement?.classList.contains("engine-drag-handle") ?? false));

  // the dock chips drag too, and a drag never counts as a click (no search opens)
  await pg.goto(`${BASE}#`);
  await pg.fill("#q", "libgen"); // the chips show only while a query is typed
  await pg.waitForSelector(".dock-chip");
  const sent = (await opened()).length;
  const c0 = (await pg.locator(".dock-chip").nth(0).boundingBox())!;
  const c1 = (await pg.locator(".dock-chip").nth(1).boundingBox())!;
  await pg.mouse.move(c0.x + c0.width / 2, c0.y + c0.height / 2);
  await pg.mouse.down();
  await pg.mouse.move(c0.x + c0.width / 2 + 10, c0.y + c0.height / 2, { steps: 3 });
  await pg.mouse.move(c1.x + c1.width - 4, c1.y + c1.height / 2, { steps: 8 });
  await pg.mouse.up();
  check("dock: dragging a chip reorders it and saves", (await stored()).slice(0, 2).join() === "y,g", await stored());
  check("dock: a drag does not open a search", (await opened()).length === sent);
  await pg.locator(".dock-chip").first().click();
  check("dock: a click on a chip opens that engine", (await opened()).at(-1) === "https://yandex.com/search/?text=libgen", await opened());
  await pg.fill("#q", "");
  await pg.goto(`${BASE}#settings`);
  await pg.waitForSelector(".engine-sort-item");
  await pg.locator('.engine-sort-item[data-key="g"] .engine-drag-handle').focus();
  await pg.keyboard.press("ArrowUp");

  // suggestions: opt-in, answered by a stubbed JSONP script (the real endpoints are never contacted)
  await pg.route("https://suggestqueries.google.com/**", (route) => {
    const cb = new URL(route.request().url()).searchParams.get("callback");
    return route.fulfill({ contentType: "text/javascript", body: `${cb}(["libgen",["libgen mirror","libgen proxy"]])` });
  });
  check("suggest: off by default", (await pg.locator('.opt-btn[aria-pressed=true]', { hasText: "Off" }).count()) === 1);
  await pg.locator(".opt-btn", { hasText: "Google" }).click();
  check("suggest: choice is saved", JSON.parse((await pg.evaluate(() => localStorage.getItem("fh1")))!).suggest === "g");
  await pg.goto(`${BASE}#`);
  await pg.fill("#q", "libgen");
  await pg.waitForSelector("#list .sg");
  check("suggest: their card sits above FMHY's", (await pg.locator("#list .sg").count()) === 2 && /^suggestions/i.test(await pg.locator("#list .card").first().innerText()));
  await pg.keyboard.press("ArrowDown");
  await pg.keyboard.press("Enter");
  check("suggest: Enter on a suggestion searches it", (await opened()).at(-1) === "https://www.google.com/search?q=libgen%20mirror", await opened());
  await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem("fh1")!); o.suggest = ""; localStorage.setItem("fh1", JSON.stringify(o)); });
  await pg.reload();
  await pg.waitForSelector("#cats .cat");

  // ---------- as a home page: same tab by default, and `?q=` for the address bar ----------
  const hctx = await browser.newContext({ serviceWorkers: "block" });
  const hp = await hctx.newPage();
  await hp.route("https://www.google.com/**", (route) => route.fulfill({ contentType: "text/html", body: "stub" }));
  await hp.goto(`${BASE}?q=password%20manager`);
  await hp.waitForSelector("#list .card");
  check("?q=: the query is searched and leaves the address", (await hp.inputValue("#q")) === "password manager" && !hp.url().includes("?q="), hp.url());
  await hp.focus("#q");
  await hp.keyboard.press("Enter");
  await hp.waitForURL(/google\.com/);
  check("home: links open in the same tab by default", hctx.pages().length === 1);
  await hctx.close();

  // ---------- offline via service worker ----------
  const swReady = await pg.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => 1), new Promise<number>((r) => setTimeout(() => r(0), 10_000))]));
  check("offline: service worker becomes ready", swReady === 1);
  await pg.waitForTimeout(1500);
  await ctx.setOffline(true);
  await pg.reload();
  await pg.waitForSelector("#cats .cat");
  await pg.fill("#q", "vlc");
  await pg.waitForTimeout(500);
  check("offline: reload and search work from cache", (await pg.locator("#list .ln").count()) > 0);
  await ctx.setOffline(false);
  await ctx.close();

  // ---------- phone: bar and views stay put ----------
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mp = await mctx.newPage();
  await mp.goto(BASE);
  await mp.waitForSelector("#cats .cat");
  await mp.locator("#q").tap();
  await mp.evaluate(() => {
    (window as any).__rebuilds = 0;
    new MutationObserver(() => (window as any).__rebuilds++).observe(document.getElementById("list")!, { childList: true });
  });
  await mp.keyboard.type("anime", { delay: 10 });
  await mp.waitForSelector("#list .ln");
  check("phone: result list is rebuilt at most twice per query", (await mp.evaluate(() => (window as any).__rebuilds)) <= 2);
  const afterField = (await mp.locator("#panel .field").boundingBox())!;
  check("phone: overlay input stays at the top", afterField.y >= 0 && afterField.y < 120, afterField);
  check("phone: typing animates nothing", (await mp.evaluate(() => document.getAnimations().length)) === 0);
  await mp.locator("#clr").tap();
  await mp.waitForTimeout(200);
  await mp.locator("#t-ai").tap();
  await mp.waitForSelector("#view h1");
  check("phone: section hides the home blocks", !(await mp.locator("#home").isVisible()));
  check("phone: a new screen fades in", (await mp.evaluate(() => getComputedStyle(document.querySelector(".shell")!).animationName)) === "fade-in");
  const brand = (await mp.locator(".brand").boundingBox())!;
  check("phone: the brand is at least 44px", brand.width >= 43.5 && brand.height >= 43.5, brand);
  await mctx.close();
} finally {
  // ---------- screens keep their state (each of these was once broken) ----------
  const rctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: "block" });
  const rp = await rctx.newPage();
  const thrown: string[] = [];
  rp.on("pageerror", (e) => thrown.push(e.message));
  const goHash = async (h: string) => {
    await rp.evaluate((x) => (location.hash = x), h);
    await rp.waitForTimeout(400);
  };
  const stored = () => rp.evaluate(() => JSON.parse(localStorage.getItem("fh1") ?? "{}"));
  await rp.goto(BASE);
  await rp.waitForSelector("#cats .cat");
  await rp.waitForTimeout(600);
  await goHash("video");
  check("title: a category names itself", /Movies/.test(await rp.title()), await rp.title());
  await goHash("%");
  check("route: a mangled address falls back to home", (await rp.isVisible("#home")) && thrown.length === 0, thrown);

  if (await rp.locator("#t-posts").count()) {
    await goHash("posts");
    await rp.click('.doc a.n[href^="#posts/"]');
    await rp.waitForSelector(".post-body");
    check("posts: no wrapped line or rule is left as text", (await rp.locator(".post-body p", { hasText: /^\*\*\*$/ }).count()) === 0);
    check("posts: an in-app link is not recorded in Recent", !((await stored()).recents ?? []).length);
    await rp.evaluate(() => scrollTo(0, 600));
    await rp.fill("#q", "vlc");
    await rp.waitForTimeout(300);
    await rp.keyboard.press("Escape");
    await rp.waitForTimeout(300);
    check("posts: closing a search leaves the scroll as it was", (await rp.evaluate(() => scrollY)) === 600, await rp.evaluate(() => scrollY));
    await rp.click(".post-back");
    await rp.waitForTimeout(400);
    check("posts: back from a post shows the list", (await rp.locator(".post-body").count()) === 0 && (await rp.innerText("#view h1")) === "Posts");
  }

  // the search heading for the section already in the address still jumps to it
  await goHash("internet-tools");
  const toList = async () => {
    await rp.fill("#q", "password manager");
    await rp.waitForTimeout(300);
    await rp.click("#list a.crumb >> nth=0");
    await rp.waitForTimeout(400);
    return rp.evaluate(() => scrollY);
  };
  const first = await toList();
  await rp.evaluate(() => scrollTo(0, 0));
  check("search: the same heading jumps again", first > 0 && (await toList()) === first);

  // the selected line of a cut-off card is never under its fade
  await rp.fill("#q", "password manager");
  await rp.waitForTimeout(300);
  await rp.keyboard.press("ArrowDown");
  for (let i = 0; i < 9; i++) await rp.keyboard.press("ArrowRight");
  check(
    "search: the selected line is clear of the fade",
    await rp.evaluate(() => {
      const line = document.querySelector("#list .ln.on")!.getBoundingClientRect();
      const box = document.querySelector("#list .card.on .lines")!;
      const r = box.getBoundingClientRect();
      const fade = box.classList.contains("clip") ? 1.4 * parseFloat(getComputedStyle(box).lineHeight) : 0;
      return line.bottom <= r.bottom - fade + 1;
    }),
  );
  await rp.fill("#q", "");

  // shelf: Undo puts a tile back in its place; Escape ends editing
  await rp.evaluate(() => localStorage.setItem("fh1", JSON.stringify({ ev: 2, own: 1, pins: [["https://a.example/", "A"], ["https://b.example/", "B"]] })));
  await goHash("");
  await rp.reload();
  await rp.waitForSelector("#pins a.pin");
  await rp.click("#edit");
  await rp.click(".rm >> nth=0");
  await rp.click(".toast-undo");
  check("shelf: Undo restores the order", (await rp.locator("#pins a.pin .lb").allInnerTexts()).join() === "A,B");
  await rp.keyboard.press("Escape");
  check("shelf: Escape ends editing", (await rp.locator("#pins.edit").count()) === 0);
  await rp.click("#pins a.pin >> nth=0", { button: "right" });
  check("shelf: a right click is not a visit", !((await stored()).recents ?? []).length);

  await rp.evaluate(() => localStorage.setItem("fh1", JSON.stringify({ ev: 2, star: 1 })));
  await rp.reload();
  await rp.waitForSelector("#cats .cat");
  if (await rp.locator("#t-posts").count()) {
    await goHash("posts");
    check("picks only: posts are all still listed", (await rp.locator("#view .doc .ln").count()) > 12);
  }
  await goHash("video");
  check("picks only: the page says so", /picks only/.test(await rp.innerText("#view .lede")));
  await rctx.close();

  await browser.close();
  server?.kill();
}

console.log(`\n${fails} failure(s)`);
process.exit(fails ? 1 : 0);
