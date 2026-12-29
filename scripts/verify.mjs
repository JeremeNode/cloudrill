#!/usr/bin/env node
// Zero-dependency checks for the static app. Run: node scripts/verify.mjs
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { crc32, inflateRawSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = p => readFileSync(join(ROOT, p), "utf8");
const failures = [];
const files = new Set();
let checks = 0;
let current = "";

function ok(condition, message) {
  checks++;
  if (!condition) failures.push(`[${current}] ${message}`);
  return !!condition;
}

// A section that throws, or that asserts nothing, fails the run.
function section(name, body) {
  current = name;
  const before = checks, failed = failures.length;
  try {
    body();
  } catch (error) {
    failures.push(`[${name}] crashed: ${error.stack?.split("\n").slice(0, 6).join("\n") ?? error}`);
  }
  if (checks === before) failures.push(`[${name}] ran 0 assertions`);
  console.log(`${failures.length === failed ? "ok  " : "FAIL"} ${name} (${checks - before} assertions)`);
}

function walk(dir = ROOT) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === ".git" || entry.name === "node_modules") return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [relative(ROOT, path).split(sep).join("/")];
  });
}

function compiles(source, filename) {
  try {
    new vm.Script(source, { filename });
    return true;
  } catch (error) {
    ok(false, `${filename}: ${error.message}\n${error.stack.split("\n").slice(0, 3).join("\n")}`);
    return false;
  }
}

const unique = (values, label) => {
  const repeated = [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
  ok(values.length > 0, `${label}: list is empty`);
  ok(repeated.length === 0, `${label}: duplicate ${repeated.join(", ")}`);
};

const repoFiles = walk();
const sources = new Map(repoFiles.filter(f => f.endsWith(".js")).map(f => [f, read(f)]));
const html = repoFiles.includes("index.html") ? read("index.html") : "";
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(([, attrs, body]) => ({
  src: attrs.match(/\bsrc="([^"]*)"/)?.[1],
  body,
}));

section("syntax", () => {
  for (const [file, source] of sources) {
    files.add(file);
    if (compiles(source, file)) ok(true);
  }
  scripts.filter(s => !s.src).forEach((s, i) => {
    if (compiles(s.body, `index.html inline script ${i + 1}`)) ok(true);
  });
});

section("assets", () => {
  if (ok(html, "index.html is missing")) files.add("index.html");
  const markup = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, "$1$2")
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, "$1$2");
  const refs = [...markup.matchAll(/<[a-z][^>]*?\s(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(m => m[1] ?? m[2]);
  for (const css of repoFiles.filter(f => f.endsWith(".css")))
    refs.push(...[...read(css).matchAll(/url\(\s*(["']?)(?!data:)([^)"']+)\1\s*\)/g)].map(m => m[2]));
  for (const source of sources.values())
    refs.push(...[...source.matchAll(/\bfetch\(\s*["']([^"']+)["']/g)].map(m => m[1]));

  const local = refs.filter(ref => !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref));
  ok(local.length > 0, "found no local asset references");
  for (const ref of local) {
    const path = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^\.\//, "");
    ok(!path.startsWith("/"), `${ref}: root-absolute paths break under the GitHub Pages /cloudrill/ prefix`);
    // Compared against the directory listing, so a wrong-case name fails here as it would on Pages.
    ok(repoFiles.includes(path), `${ref}: file does not exist (case-sensitive)`);
  }
  for (const { src } of scripts)
    if (src) ok(!/^(?:[a-z]+:)?\/\//i.test(src), `${src}: third-party scripts are not allowed`);
  for (const [file, source] of sources)
    ok(!/\b(?:XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b|\bfetch\(\s*["'`](?:https?:)?\/\//.test(source),
      `${file}: network call found; progress and data must stay in the browser`);
});

// A DOM that accepts anything and does nothing, so the real app scripts can load in Node.
function inert(initial = {}) {
  const props = new Map(Object.entries(initial));
  return new Proxy(function () {}, {
    get(_, key) {
      if (props.has(key)) return props.get(key);
      if (key === Symbol.toPrimitive) return hint => (hint === "number" ? 0 : "");
      if (key === Symbol.iterator) return function* () {};
      if (key === "then") return undefined;
      if (key === "length") return 0;
      const child = inert();
      props.set(key, child);
      return child;
    },
    set(_, key, value) {
      props.set(key, value);
      return true;
    },
    apply: () => inert(),
    construct: () => inert(),
  });
}

function loadApp(saved = {}) {
  const storage = new Map(Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)]));
  const elements = new Map();
  const byId = id => elements.get(id) ?? elements.set(id, inert()).get(id);
  const nothing = () => 0;
  // intro.js reads the logo's path data out of the page while it loads.
  const paths = [...(html.match(/<h1 class="logo">[\s\S]*?<\/h1>/)?.[0] ?? "").matchAll(/\sd="([^"]+)"/g)]
    .map(([, d]) => inert({ getAttribute: () => d }));
  const logo = inert({ querySelectorAll: () => paths });
  const context = vm.createContext({
    console,
    document: inert({
      getElementById: byId,
      querySelector: selector => (selector === ".logo svg" ? logo : inert()),
      querySelectorAll: () => [],
      hidden: false,
    }),
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => void storage.set(k, String(v)),
      removeItem: k => void storage.delete(k),
    },
    navigator: inert({ userAgent: "node" }),
    location: inert({ origin: "http://localhost" }),
    performance: { now: () => 0 },
    matchMedia: () => ({ matches: true, addEventListener: nothing }),
    addEventListener: nothing,
    removeEventListener: nothing,
    postMessage: nothing,
    scrollTo: nothing,
    setTimeout: nothing,
    setInterval: nothing,
    clearTimeout: nothing,
    clearInterval: nothing,
    requestAnimationFrame: nothing,
    cancelAnimationFrame: nothing,
    ResizeObserver: inert(),
    IntersectionObserver: inert(),
    AudioContext: inert(),
    Path2D: inert(),
    CSS: inert(),
    innerWidth: 1280,
    innerHeight: 800,
    scrollY: 0,
    devicePixelRatio: 1,
  });
  context.window = vm.runInContext("globalThis", context);
  // Seeded, so shuffled question options are the same on every run.
  // The lexical Math keeps cloud.js's dot layout off the slow contextified-global lookup.
  vm.runInContext("const Math=globalThis.Math;{let s=1;Math.random=()=>(s=(s*48271)%2147483647)/2147483647}", context);
  for (const { src, body } of scripts) {
    const file = src ?? "index.html";
    vm.runInContext(src ? sources.get(src) : body, context, { filename: file, timeout: 5000 });
  }
  return { context, run: code => vm.runInContext(code, context) };
}

let app;
section("boot", () => {
  ok(scripts.length > 0, "index.html has no scripts");
  app = loadApp();
  ok(app.run("typeof APP === 'object' && APP.CARDS.length > 0"), "APP has no cards after start()");
});

section("terms", () => {
  const { run } = app;
  const [DATA, SECT, CLASH, WHY] = run("[DATA, SECT, CLASH, WHY]");
  const { CARDS, BY, ROWS } = run("APP");
  unique(CARDS.map(c => c.id), "card ids");
  unique([...SECT], "section names");

  const made = [];
  for (const [s, term, meaning, extra = {}] of DATA) {
    ok(Number.isInteger(s) && s >= 0 && s < SECT.length, `${term}: unknown section ${s}`);
    ok(term && meaning, `row in section ${s} is missing its term or meaning`);
    const kinds = s === 11 ? ["err", "fix"] : s === 12 ? ["int"] : ["std"];
    for (const part of extra.p ?? [[term, null, null, extra]])
      for (const kind of kinds) made.push(`${kind}:${part[0]}${part[3]?.tag ? ` (${part[3].tag})` : ""}`);
  }
  // card() silently drops a second card with the same id. These repeats are intentional.
  const shared = new Set(["std:High availability"]);
  unique(made.filter((key, i) => !(shared.has(key) && made.indexOf(key) !== i)), "terms in DATA");
  ok(CARDS.length === made.length - shared.size, `expected ${made.length - shared.size} cards, built ${CARDS.length}`);

  for (const card of CARDS) {
    ok(card.m, `${card.id}: empty meaning`);
    ok([...card.near].every(Boolean), `${card.id}: "near" names a term that does not exist (${card.o.near})`);
    const row = ROWS[card.row];
    if (card.f != null && !row.solo)
      ok((row.q || row.m).toLowerCase().includes(card.f.toLowerCase()),
        `${card.id}: "${card.f}" is not part of the row wording, so the underline breaks`);
  }
  for (const pair of CLASH)
    for (const name of pair)
      ok(CARDS.some(c => c.t === name), `CLASH names unknown term "${name}"`);

  const keys = [...sources.get("explanations.js").matchAll(/^"([^"]+)":/gm)].map(m => m[1]);
  unique(keys, "explanation keys");
  for (const card of CARDS) ok(WHY[card.id], `${card.id}: no technical explanation`);
  for (const key of Object.keys(WHY)) ok(BY[key], `explanations.js: "${key}" matches no card`);
});

const termsExist = (where, terms) => {
  const { BY } = app.run("APP");
  ok(terms?.length > 0, `${where}: lists no terms`);
  for (const term of terms ?? []) ok(BY[term], `${where}: unknown term "${term}"`);
};

section("outages", () => {
  const calls = app.run("APP.games.call.CALLS");
  unique(calls.map(c => c.id), "outage ids");
  for (const c of calls) {
    ok(c.name && c.page && c.line && c.rate > 0 && c.par > 0 && c.bad > 0 && c.bad <= 1, `${c.id}: bad header fields`);
    ok(c.map.includes(c.cause), `${c.id}: cause "${c.cause}" is not on the map`);
    for (const look of c.looks) {
      ok(look.q && look.cmd && look.out && look.say && look.min > 0, `${c.id}: incomplete clue "${look.q}"`);
      for (const part of [look.fine, look.odd])
        if (part) ok(c.map.includes(part), `${c.id}: clue points at unknown part "${part}"`);
    }
    ok(c.fixes.every(f => f.t && f.after && f.min > 0), `${c.id}: incomplete fix`);
    const clean = c.fixes.filter(f => f.ok && !f.risky && !f.slow);
    ok(clean.length > 0, `${c.id}: no clean fix, so 3 stars is impossible`);
    ok(c.fixes.some(f => !f.ok), `${c.id}: no wrong fix to rule out`);
    const senior = c.looks.filter(l => l.key).reduce((n, l) => n + l.min, 0) + Math.min(...clean.map(f => f.min));
    ok(c.looks.some(l => l.key) && senior <= c.par, `${c.id}: senior path takes ${senior} min but par is ${c.par}`);
    termsExist(`outage ${c.id}`, c.terms);
  }
});

section("drills", () => {
  const spots = app.run("APP.games.spot.S");
  unique(spots.map(s => s.id), "find-the-mistake ids");
  for (const s of spots) {
    ok(s.kind && s.goal && s.why && s.fix, `${s.id}: missing text`);
    ok(s.lines.length > 1 && s.lines.every(l => l.length === 2), `${s.id}: each line needs code and a plain meaning`);
    ok(s.bad.length > 0 && s.bad.every(i => Number.isInteger(i) && i >= 0 && i < s.lines.length),
      `${s.id}: bad line index out of range`);
    termsExist(`drill ${s.id}`, s.terms);
  }

  const questions = app.run("APP.games.talk.Q");
  unique(questions.map(q => q.id), "interview ids");
  for (const q of questions) {
    ok([1, 2, 3].includes(q.level) && q.q && q.points.length > 0, `${q.id}: bad level, question or points`);
    termsExist(`interview ${q.id}`, q.terms);
  }

  const clips = app.run("APP.games.reel.CLIPS");
  unique(clips.map(c => c.id), "story ids");
  for (const c of clips) {
    ok(c.shots.length > 0 && c.shots.every(s => s.say), `${c.id}: empty shot`);
    const [question, options] = c.q;
    ok(question && options.length === 3 && new Set(options).size === 3, `${c.id}: needs 3 distinct options`);
    if (c.src) ok(c.src[0] && c.src[1].startsWith("https://"), `${c.id}: source needs a label and https link`);
    termsExist(`story ${c.id}`, c.terms);
  }

  const bosses = app.run("APP.games.boss.BOSS");
  ok(bosses.length === app.run("SECT.length"), "there must be one boss per section");
  unique(bosses.map(b => b.name), "boss names");
  for (const [s, b] of bosses.entries()) {
    ok(b.art.every(row => row.length === b.art[0].length && /^[.#+o]+$/.test(row)), `${b.name}: malformed art`);
    ok(app.run(`APP.CARDS.filter(c => c.s === ${s} && !/^the-/.test(c.id)).length`) >= 3, `${b.name}: too few terms`);
  }

  const things = app.run("APP.games.sort.THING");
  unique(things.map(t => t[0]), "sort names");
  for (const [name, bin, what] of things) ok([0, 1, 2, 3].includes(bin) && what, `sort "${name}": bad bin or meaning`);

  const games = app.run("Object.keys(APP.games)");
  for (const [file, source] of sources)
    for (const [, key] of source.matchAll(/(?:\bA\.open\("|data-play=")(\w+)"/g))
      ok(games.includes(key), `${file}: opens unknown game "${key}"`);
});

section("lessons", () => {
  const lessons = app.run("APP.games.teach.LESSONS");
  const icons = sources.get("teach.js").match(/^const ICON=(\{.*\});?$/m)?.[1];
  ok(icons, "could not find ICON in teach.js");
  const kinds = Object.keys(vm.runInNewContext(`(${icons})`));
  const onNode = ["run", "kill", "up", "bad", "good", "auto", "heal", "ring"];
  unique(lessons.map(l => l.id), "lesson ids");
  for (const lesson of lessons) {
    termsExist(`lesson ${lesson.id}`, lesson.terms);
    ok(lesson.name && lesson.mins > 0 && lesson.steps.length > 0, `${lesson.id}: empty lesson`);
    let nodes = new Set();
    lesson.steps.forEach((step, i) => {
      const at = `lesson ${lesson.id} step ${i + 1}`;
      ok(step.say || step.try || step.ask, `${at}: has no say, try or ask`);
      if (step.try) ok(["kill", "traffic", "add", "any"].includes(step.until), `${at}: unknown "until" ${step.until}`);
      if (step.ask)
        ok(step.opts?.length > 1 && step.right >= 0 && step.right < step.opts.length && step.yes && step.no,
          `${at}: malformed question`);
      for (const [op, id, ...rest] of step.do ?? []) {
        if (op === "clear") nodes = new Set();
        else if (op === "node") {
          const [kind, col, row] = rest;
          ok(kinds.includes(kind) && col >= 0 && col <= 11 && row >= 0 && row <= 5, `${at}: bad node "${id}"`);
          nodes.add(id);
        } else if (["link", "copy", "share"].includes(op))
          ok(nodes.has(id) && nodes.has(rest[0]), `${at}: ${op} ${id} -> ${rest[0]} names a missing node`);
        else if (onNode.includes(op)) ok(nodes.has(id), `${at}: ${op} names missing node "${id}"`);
        else ok(["zone", "traffic", "note", "pair", "gone"].includes(op), `${at}: unknown op "${op}"`);
      }
    });
  }
});

section("logic", () => {
  const { run } = app;
  const A = run("APP");
  const drill = run("__drill");
  for (const card of A.CARDS) {
    if (card.type) {
      const name = A.plain(card.t).replace(card.o.tag ? ` (${card.o.tag})` : "", "");
      ok(A.check(card, name) === true, `${card.id}: typing its own name is marked wrong`);
      ok(A.check(card, "zzzzqqqqxxxx") === false, `${card.id}: accepts gibberish`);
    }
    for (const label of [c => c.t, c => c.m]) {
      const options = [...A.options(card, label)];
      ok(options.length === 4 && options.includes(card) && new Set(options.map(label)).size === 4 &&
        !options.some(o => card.clash.has(o.id)), `${card.id}: cannot build 4 distinct, unambiguous options`);
    }
    for (const step of [0, 1, 3, 7])
      ok(["mean", "term", "type", "say"].includes(drill.kind(card, step, 1)), `${card.id}: no question kind`);
    ok(drill.hint(card)[0], `${card.id}: empty hint`);
  }

  const fresh = A.plan();
  ok(fresh.due.length === 0 && fresh.fresh.length === 15, "a new learner should get 15 new terms and no reviews");
  ok(A.streak() === 0, "a new learner has no streak");

  // Saved progress is keyed by these localStorage names and card ids; changing either wipes real users.
  const today = A.day(), [first, second] = A.CARDS;
  const returning = loadApp({
    "cloud-terms-drill": { c: { [first.id]: [2, today, 0, 1], [second.id]: [2, today + 3, 0, 1] }, d: { [today]: [2, 2, 0] }, n: 15 },
    "cloud-terms-drill-games": { z: 0, call: { "bad-deploy": [3, 1, 1, 6] } },
  }).run("APP");
  const plan = returning.plan();
  ok(plan.due.length === 1 && plan.due[0].id === first.id, "saved progress was not restored from localStorage");
  ok(returning.streak() === 1, "saved streak was not restored");
  ok(returning.games.call.next().id !== "bad-deploy", "saved game results were not restored");

  const swamped = loadApp({
    "cloud-terms-drill": { c: Object.fromEntries(A.CARDS.slice(0, 60).map(c => [c.id, [1, today, 0, 1]])), d: {}, n: 15 },
  }).run("APP").plan();
  ok(swamped.paused && swamped.fresh.length === 0, "60 waiting reviews should pause new terms");
});

section("coach", () => {
  // Walk the whole guided path and the rank ladder on a clean profile.
  const { run } = loadApp();
  const A = run("APP");
  const seen = new Set();
  for (let i = 0; i < 100; i++) {
    const step = A.choose();
    const id = step.k === "teach" ? `l-${step.a}` : step.k === "talk" ? `q-${step.a}` : step.k === "boss" ? `s${step.a}`
      : step.k === "call" || step.k === "spot" ? step.a : "run";
    ok(step.title && !step.title.includes("undefined"), `coach step ${step.k}:${step.a} has no title`);
    if (seen.has(`${step.k}:${id}`)) break;
    seen.add(`${step.k}:${id}`);
    A.beat(step.k === "teach" ? "talk" : step.k, id, 1);
  }
  ok(seen.size > 1, "the guided path did not advance");

  const { games } = A;
  for (const id of Object.keys(A.BY)) run("__drill").S.c[id] = [7, A.day() + 30, 0, 1];
  for (const c of games.call.CALLS) A.beat("call", c.id, 3, c.par);
  for (const s of games.spot.S) A.beat("spot", s.id, 3);
  for (const l of games.teach.LESSONS) A.beat("talk", `l-${l.id}`, 1);
  for (const q of games.talk.Q) A.beat("talk", `q-${q.id}`, 5);
  for (let s = 0; s < games.boss.BOSS.length; s++) A.beat("boss", `s${s}`, 3);
  A.beat("drive", "run", 1000);
  for (const lab of ["page", "box", "code", "fail"]) A.mark("lab", lab, true);
  ok(A.rank() === 4, `finishing everything only reaches rank ${A.rank()} of 4; a target is unreachable`);
});

section("stated counts", () => {
  const actual = {
    "terms": app.run("APP.CARDS.length"),
    "find-the-mistake drills": app.run("APP.games.spot.S.length"),
    "outages": app.run("APP.games.call.CALLS.length"),
  };
  for (const [file, text] of [["README.md", read("README.md")], ["index.html", html]])
    for (const [noun, count] of Object.entries(actual))
      for (const [claim, n] of text.matchAll(new RegExp(`\\b(\\d+) ${noun}\\b`, "g")))
        ok(Number(n) === count, `${file} says "${claim}" but the app has ${count}`);
});

function unzip(zip) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("zip has no end-of-central-directory record");
  const entries = new Map();
  let at = zip.readUInt32LE(end + 16);
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error(`bad central directory entry ${i}`);
    const method = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), local = zip.readUInt32LE(at + 42);
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    if (zip.readUInt32LE(local) !== 0x04034b50) throw new Error(`${name}: bad local header`);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const raw = zip.subarray(start, start + packed);
    const data = method === 8 ? inflateRawSync(raw) : raw;
    ok(method === 0 || method === 8, `${name}: unsupported compression ${method}`);
    ok(data.length === zip.readUInt32LE(at + 24) && crc32(data) === zip.readUInt32LE(at + 16), `${name}: corrupt`);
    ok(!name.startsWith("/") && !name.split("/").includes(".."), `${name}: unsafe path`);
    ok(!entries.has(name), `${name}: duplicate zip entry`);
    entries.set(name, data);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return entries;
}

section("addon.json", () => {
  const addon = JSON.parse(read("addon.json"));
  files.add("addon.json");
  ok(Object.keys(addon).sort().join() === "name,zip", `expected exactly "name" and "zip", got ${Object.keys(addon)}`);
  ok(/^[\w.-]+\.zip$/.test(addon.name), `name must be a plain .zip filename, got ${addon.name}`);
  const zip = Buffer.from(addon.zip, "base64");
  ok(zip.toString("base64") === addon.zip, "zip is not clean base64");

  const entries = unzip(zip);
  const text = name => entries.get(name)?.toString("utf8");
  const manifest = JSON.parse(text("manifest.json"));
  ok(manifest.manifest_version === 3 && manifest.name && /^\d+(\.\d+){0,3}$/.test(manifest.version),
    "manifest.json needs manifest_version 3, a name and a version");
  const needed = [
    ...Object.values(manifest.icons ?? {}),
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    ...(manifest.content_scripts ?? []).flatMap(s => [...(s.js ?? []), ...(s.css ?? [])]),
    ...[...(text(manifest.action?.default_popup) ?? "").matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]),
  ].filter(Boolean);
  ok(needed.length > 0, "manifest.json references no files");
  for (const name of needed) ok(entries.has(name), `manifest references missing file ${name}`);
  for (const [name, data] of entries)
    if (name.endsWith(".js") && compiles(data.toString("utf8"), `addon.json:${name}`)) ok(true);

  // The add-on and the page share progress by card id.
  const cards = vm.runInNewContext(`${text("terms.js")};CLOUDRILL.cards`);
  const { BY } = app.run("APP");
  unique(cards.map(c => c.i), "add-on card ids");
  const own = new Set(cards.map(c => c.i));
  for (const card of cards) {
    ok(BY[card.i]?.k === card.k, `add-on card "${card.i}" no longer exists in the app; rebuild the add-on`);
    ok(card.d.every(id => own.has(id)), `add-on card "${card.i}" has a wrong choice that does not exist`);
  }
});

current = "guard";
if (files.size === 0 || checks === 0) failures.push("[guard] nothing was verified");

if (failures.length) {
  console.error(`\n${failures.slice(0, 50).join("\n")}`);
  if (failures.length > 50) console.error(`... and ${failures.length - 50} more`);
}
console.log(`\n${files.size} files, ${checks} assertions, ${failures.length} failures (${Math.round(performance.now())} ms)`);
process.exitCode = failures.length ? 1 : 0;
