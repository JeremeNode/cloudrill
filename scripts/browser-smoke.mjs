#!/usr/bin/env node
// Real-browser smoke test of the static app. Playwright is installed outside the repo, so the repo stays clean:
//   npm install --prefix /tmp/pw playwright@1.66.1 && /tmp/pw/node_modules/.bin/playwright install chromium
//   PLAYWRIGHT_DIR=/tmp/pw node scripts/browser-smoke.mjs
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "/cloudrill/"; // the same path prefix GitHub Pages serves it under
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800, touch: false },
  { name: "mobile", width: 390, height: 844, touch: true },
];
// Every viewport must reach all of these, so a flow that silently stops running fails the check.
const SCREENS = [
  "today", "drill question", "drill answered", "study", "study topic", "study search result",
  "play", "spot question", "spot solved", "outage start", "outage fixed", "outage list", "progress", "after reload",
];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml",
};

const failures = [];
let checks = 0, screens = 0;

let chromium;
try {
  const from = process.env.PLAYWRIGHT_DIR ? resolve(process.env.PLAYWRIGHT_DIR, "package.json") : import.meta.url;
  ({ chromium } = createRequire(from)("playwright"));
} catch (error) {
  console.error(`Cannot load Playwright: ${error.message.split("\n")[0]}\nSee the install commands at the top of this script.`);
  process.exit(1);
}

const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const file = resolve(ROOT, path.slice(BASE.length) || "index.html");
    if (!path.startsWith(BASE) || !file.startsWith(ROOT + sep)) throw new Error("outside the app");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

async function smoke(browser, origin, { name, width, height, touch }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const reached = new Set();
  let at = "load", fonts = "not requested";
  const fail = message => failures.push(`[${name} / ${at}] ${message}`);

  page.on("console", m => m.type() === "error" && fail(`console.error: ${m.text()} ${m.location().url}`));
  page.on("pageerror", error => fail(`uncaught exception: ${error.stack ?? error}`));
  page.on("crash", () => fail("page crashed"));
  context.on("requestfailed", r => fail(`request failed: ${r.url()} (${r.failure()?.errorText})`));
  context.on("response", r => r.status() >= 400 && fail(`HTTP ${r.status()}: ${r.url()}`));
  // The web fonts are the only outside request the app makes. They load for real, so layout is
  // measured in Geist, but an outage at the font host is not a failure of this repo.
  await context.route(url => url.origin !== origin, async route => {
    const url = new URL(route.request().url());
    if (!FONT_HOSTS.includes(url.hostname)) {
      fail(`unexpected third-party request: ${url.href}`);
      return route.fulfill({ status: 204 });
    }
    try {
      const response = await route.fetch({ timeout: 10_000 });
      if (!response.ok()) throw new Error(`HTTP ${response.status()}`);
      if (fonts !== "unavailable") fonts = "loaded";
      await route.fulfill({ response });
    } catch {
      fonts = "unavailable";
      await route.fulfill({ status: 200, contentType: "text/css", headers: { "access-control-allow-origin": "*" }, body: "" });
    }
  });

  const $ = selector => page.locator(selector);
  // The app scrolls and folds things on a delay, so wait until the target has held still before pressing it.
  const press = async (selector, quiet = 200) => {
    await page.waitForFunction(([s, ms]) => {
      const e = document.querySelector(s);
      if (!e) return false;
      const r = e.getBoundingClientRect(), key = `${s} ${r.x} ${r.y} ${scrollY}`;
      if (window.__held?.key !== key) window.__held = { key, since: performance.now() };
      return performance.now() - window.__held.since >= ms;
    }, [selector, quiet]);
    await (touch ? $(selector).tap() : $(selector).click());
  };
  const tab = id => press(`nav.${touch ? "tabbar" : "tabs"} [data-tab="${id}"]`);
  const until = async (expected, condition, arg, timeout = 5000) => {
    try {
      await page.waitForFunction(condition, arg, { timeout });
    } catch (error) {
      throw new Error(`expected ${expected} (${error.message.split("\n")[0]})`);
    }
    checks++;
  };
  const shows = (selector, text) => until(`${selector} to show${text ? ` "${text}"` : ""}`, ([s, t]) => {
    const e = document.querySelector(s);
    return !!e && e.checkVisibility() && (!t || e.textContent.includes(t));
  }, [selector, text]);
  const hides = selector => until(`${selector} to be hidden`, s => !document.querySelector(s)?.checkVisibility(), selector);
  const count = (selector, n) => until(`${n} of ${selector}`, ([s, k]) => document.querySelectorAll(s).length === k, [selector, n]);

  async function screen(label) {
    at = label;
    const m = await page.evaluate(async () => {
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const past = [...document.body.querySelectorAll("*")]
        .filter(e => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 1)
        .slice(0, 5).map(e => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}.${[...e.classList].join(".")}`);
      return { scroll: document.documentElement.scrollWidth, inner: innerWidth, past };
    });
    // A phone browser widens innerWidth to fit content that is too wide, so pin it to the viewport as well.
    if (m.inner !== width) fail(`window.innerWidth is ${m.inner}, expected ${width}`);
    if (m.scroll > m.inner) fail(`horizontal overflow: scrollWidth ${m.scroll} > ${m.inner}; past the edge: ${m.past.join(", ")}`);
    checks += 2;
    screens++;
    reached.add(label);
  }

  // The opening animation covers the page; intro.js hides its canvas when it finishes. It slows down
  // with the frame rate, and intro.js only forces it to end after 9 seconds.
  async function opened() {
    await until("the app to boot", () => window.APP?.CARDS.length > 0 && document.getElementById("intro").hidden, undefined, 20_000);
    await shows("#today");
  }

  try {
    await page.goto(origin + BASE, { waitUntil: "load" });
    await opened();
    await count("#plan li button#go", 1);
    await screen("today");

    // ---- the drill: one right answer, one wrong ----
    at = "drill";
    await press("#go");
    await shows("#play");
    await hides("#home");
    for (const right of [true, false]) {
      await count("#answers .opts button", 4);
      const pick = await page.evaluate(ok => {
        const { c, opts } = window.__drill.cur;
        return opts.findIndex(o => (o === c) === ok);
      }, right);
      if (right) await screen("drill question");
      at = "drill";
      const asked = await page.evaluate(() => window.__drill.cur.c.id);
      await press(`#answers button[data-i="${pick}"]`);
      await shows("#after h2", right ? "Right" : "Not this time");
      await count("#answers button.ok", 1);
      await count("#answers button.no", right ? 0 : 1);
      await until("the other answers to fold away", () => [...document.querySelectorAll("#answers .gone")].every(e => !e.checkVisibility()));
      if (right) await screen("drill answered");
      await press("#next", 500);
      await hides("#after");
      await until("the next question", before => window.__drill.cur.c.id !== before && !window.__drill.cur.done, asked);
    }
    await until("both answers saved in the browser", () => {
      const [answers, correct] = Object.values(JSON.parse(localStorage.getItem("cloud-terms-drill")).d)[0];
      return answers === 2 && correct === 1;
    });
    await press("#stop");
    await shows("#today");

    // ---- study: a topic, covered and uncovered, then search ----
    at = "study";
    await tab("study");
    await shows("#study");
    await hides("#today");
    await screen("study");
    const topic = await page.evaluate(() => ({
      name: window.APP.SECT[2], terms: window.APP.CARDS.filter(c => c.s === 2 && c.k !== "fix").length,
    }));
    await press('#study [data-list="2"]');
    await shows("#game h1", topic.name);
    await hides("#home");
    await count("#sList .trm", topic.terms);
    await screen("study topic");
    await press('#game [data-tool="cover"]');
    await count("#sList.cover", 1);
    await count("#sList .ans.open", 0);
    await press("#sList .trm:first-of-type .ans");
    await count("#sList .ans.open", 1);
    await press('#game .gtop [data-go="home"]');
    await shows("#study");
    await $("#find").fill("NAT gateway");
    await shows("#found [data-term]", "NAT gateway");
    await press("#found [data-term]:first-child");
    await shows("#sList .trm.flash .tnm", "NAT gateway");
    await screen("study search result");
    await press('#game .gtop [data-go="home"]');

    // ---- find the mistake: a fine line, then the bad one ----
    at = "spot";
    await tab("arcade");
    await shows("#arcade");
    await screen("play");
    await press('#arcade [data-play="spot"]');
    await shows("#game .spot h1");
    const drill = await page.evaluate(() => {
      const { S, snap } = window.APP.games.spot, s = S.find(x => x.id === snap().id);
      return { lines: s.lines.length, total: S.length, bad: s.bad[0], fine: s.lines.findIndex(([code], i) => code.trim() && !s.bad.includes(i)) };
    });
    await count(".code0 button[data-line]", drill.lines);
    await screen("spot question");
    await press(`.code0 button[data-line="${drill.fine}"]`);
    await shows("#sOut", "That line is fine");
    await count(`.code0 button.fine[data-line="${drill.fine}"]`, 1);
    await press(`.code0 button[data-line="${drill.bad}"]`);
    await shows("#sOut h2", "Got it");
    await count(`.code0 button.bad[data-line="${drill.bad}"]`, 1);
    await count(".code0 button:not(:disabled)", 0);
    await shows("#gInfo", `1 of ${drill.total} solved`);
    await screen("spot solved");
    await press('#sOut [data-go="home"]');
    await shows("#arcade");

    // ---- on call: a clue, a wrong fix, then the right one ----
    at = "outage";
    await press('#arcade [data-play="call"]');
    await shows("#game .pager h1");
    const call = await page.evaluate(() => {
      const c = window.APP.games.call.next(), look = c.looks.findIndex(l => l.key && l.odd);
      const wrong = c.fixes.findIndex(f => !f.ok), right = c.fixes.findIndex(f => f.ok && !f.risky && !f.slow);
      return {
        id: c.id, parts: c.map.length, looks: c.looks.length, total: window.APP.games.call.total,
        look, odd: c.looks[look].odd, output: c.looks[look].out, cause: c.cause, wrong, right,
        minutes: [c.looks[look].min, c.looks[look].min + c.fixes[wrong].min, c.looks[look].min + c.fixes[wrong].min + c.fixes[right].min],
      };
    });
    await count("#cMap li", call.parts);
    await count("#cLooks [data-look]", call.looks);
    await screen("outage start");
    const minutes = n => until(`the clock at ${n} minutes`, m => document.getElementById("cMin")?.textContent === m, n.toLocaleString("en-US"));
    await press(`[data-look="${call.look}"]`);
    await shows("#cLooks .clue pre", call.output);
    await shows("#cMap li.odd", call.odd);
    await minutes(call.minutes[0]);
    await press(`[data-say="${call.look}"]`);
    await shows("#cLooks .clue .say");
    await press(`[data-fix="${call.wrong}"]`);
    await shows("#cFixes .clue.lost", "work");
    await minutes(call.minutes[1]);
    await hides("#cEnd");
    await press(`[data-fix="${call.right}"]`);
    await shows("#cEnd h2", "Fixed");
    await shows("#cMap li.cause", call.cause);
    await minutes(call.minutes[2]);
    await shows("#cNext");
    await until("the result saved in the browser", id => JSON.parse(localStorage.getItem("cloud-terms-drill-games")).call[id][0] > 0, call.id);
    await screen("outage fixed");
    await press("#cAll", 1300); // the debrief scrolls into view after 1.1 s
    await count("#game .cases button", call.total);
    await count("#game .cases .pips", 1);
    await screen("outage list");
    await press('#game .gtop [data-go="home"]');

    // ---- progress, and what survives a reload ----
    at = "progress";
    await tab("progress");
    await shows("#progress");
    await count("#labs > div", 7);
    await shows("#sMet", `of ${await page.evaluate(() => window.APP.CARDS.length)}`);
    await screen("progress");
    at = "after reload";
    await page.reload({ waitUntil: "load" });
    await opened();
    await tab("arcade");
    await shows("#sSpot", `1 of ${drill.total} solved`);
    await shows("#sCall", `1 of ${call.total} fixed`);
    await screen("after reload");
  } catch (error) {
    fail(error.message);
  }

  const missed = SCREENS.filter(s => !reached.has(s));
  if (missed.length) failures.push(`[${name}] never reached: ${missed.join(", ")}`);
  console.log(`${name} ${width}x${height}: ${reached.size} of ${SCREENS.length} screens, web fonts ${fonts}`);
  await context.close();
}

let browser;
try {
  await new Promise((done, failed) => server.once("error", failed).listen(0, "127.0.0.1", done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
  console.log(`Chromium ${browser.version()} against ${origin}${BASE}`);
  for (const viewport of VIEWPORTS) await smoke(browser, origin, viewport);
} catch (error) {
  failures.push(`[setup] ${error.stack ?? error}`);
} finally {
  await browser?.close();
  server.close();
}

if (screens === 0 || checks === 0) failures.push("[guard] nothing was verified");
if (failures.length) console.error(`\n${failures.slice(0, 50).join("\n")}`);
console.log(`\n${screens} screens, ${checks} assertions, ${failures.length} failures (${Math.round(performance.now() / 1000)} s)`);
process.exitCode = failures.length ? 1 : 0;
