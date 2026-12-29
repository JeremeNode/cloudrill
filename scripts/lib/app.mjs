// Loads the real app scripts into Node with a DOM that accepts anything and only remembers
// what was set on it and who is listening, so the drill and the games can be driven for real.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

export function inert(initial = {}) {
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

export const scriptTags = html => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .map(([, attrs, body]) => ({ src: attrs.match(/\bsrc="([^"]*)"/)?.[1], body }));

// saved: localStorage contents before boot. seed: the app's Math.random. now: a fixed clock in ms.
// light: leave out cloud.js, which only draws and takes most of the boot time.
// stored: localStorage strings exactly as an earlier entries() returned them.
export function loadApp(root, { saved = {}, stored = {}, seed = 1, now, light = false } = {}) {
  const read = path => readFileSync(join(root, path), "utf8");
  const html = read("index.html");
  const storage = new Map([...Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)]), ...Object.entries(stored)]);
  const elements = new Map(), listeners = new Map();
  const byId = id => {
    if (!elements.has(id)) {
      elements.set(id, inert({
        addEventListener: (type, fn) => listeners.set(`${id} ${type}`, [...(listeners.get(`${id} ${type}`) ?? []), fn]),
      }));
    }
    return elements.get(id);
  };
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
  vm.runInContext(`const Math=globalThis.Math;{let s=${(seed % 2147483646) + 1};Math.random=()=>(s=(s*48271)%2147483647)/2147483647}`, context);
  const clock = { set: ms => vm.runInContext(`Date.now=()=>${Math.round(ms)}`, context) };
  if (now != null) clock.set(now);
  for (const { src, body } of scriptTags(html)) {
    const code = light && src === "cloud.js" ? "APP.cloud=()=>{}" : src ? read(src) : body;
    vm.runInContext(code, context, { filename: src ?? "index.html", timeout: 10_000 });
  }

  const run = code => vm.runInContext(code, context);
  // The celebration is pure canvas work, which there is nothing here to draw on.
  run("if(window.APP)APP.joy=()=>false");
  const fire = (id, type, event = {}) => {
    const fns = listeners.get(`${id} ${type}`);
    if (!fns) throw new Error(`nothing listens for ${type} on #${id}`);
    for (const fn of fns) fn({ preventDefault: nothing, stopPropagation: nothing, ...event });
  };
  const press = (id, button) => fire(id, "click", { target: { ...button, closest: () => button } });
  const entries = () => Object.fromEntries([...storage].sort(([a], [b]) => (a < b ? -1 : 1)));
  return { context, run, fire, press, byId, clock, entries };
}

// Answers the drill question on screen the way a learner would, then moves on unless told to stay.
export function answer(app, right, { next = true } = {}) {
  const cur = app.run("window.__drill.cur");
  if (!cur || cur.done) throw new Error("no question is waiting for an answer");
  const { type, c } = cur;
  if (type === "mean" || type === "term") {
    const i = [...cur.opts].findIndex(o => (o === c) === right);
    app.press("answers", { dataset: { i: String(i) } });
  } else if (type === "type") {
    const name = app.run("APP.plain")(c.t).replace(c.o.tag ? ` (${c.o.tag})` : "", "");
    app.byId("typed").value = right ? name : "zzzzqqqqxxxx";
    app.fire("answers", "submit");
  } else {
    app.press("answers", { dataset: {}, id: "flip" });
    app.press("after", { dataset: {}, id: right ? "got" : "missed" });
    return { id: c.id, type };
  }
  if (next) app.press("after", { dataset: {}, id: "next" });
  return { id: c.id, type };
}
