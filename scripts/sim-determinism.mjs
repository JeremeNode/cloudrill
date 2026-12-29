#!/usr/bin/env node
// Deterministic simulation of the two state machines: the spaced-repetition drill and the outage
// clock. A seed fixes the learner's choices, the app's shuffles and the clock. Each seed is replayed
// in a second process and the two traces must match byte for byte. Invariants are checked throughout.
// Run: node scripts/sim-determinism.mjs
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { answer, loadApp } from "./lib/app.mjs";

process.env.TZ = "UTC";
const SELF = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(SELF), "..");
const SEEDS = [1, 7, 42, 1337, 2024, 65537];
const SESSIONS = 30;
const HOUR = 36e5, DAY = 864e5;
const GAP = [0, 1, 3, 7, 14, 30, 90, 180];
const KEY = "cloud-terms-drill";

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulate(seed) {
  const chance = random(seed);
  const trace = [], violations = [];
  const stats = { answers: 0, undos: 0, reboots: 0, outages: 0 };
  const log = event => trace.push(JSON.stringify(event));
  const check = (condition, message) => {
    if (!condition && violations.length < 20) violations.push(`seed ${seed}: ${message}`);
  };

  let now = Date.UTC(2026, 0, 1, 12);
  let app = loadApp(ROOT, { seed, now, light: true });
  const saved = () => JSON.parse(app.entries()[KEY] ?? '{"c":{},"d":{}}');
  // [step, due, misses]. An unseen card is absent, or all zeros once an undo has restored it.
  const card = (state, id) => state.c[id]?.slice(0, 3) ?? [0, 0, 0];
  const active = new Set();

  for (let session = 0; session < SESSIONS; session++) {
    // Mostly the next day, sometimes after a break. Any hour from 05:00, so each is a new study day.
    const skip = chance() < 0.15 ? 2 + Math.floor(chance() * 20) : 1;
    now = Math.floor(now / DAY) * DAY + skip * DAY + (5 + Math.floor(chance() * 18)) * HOUR;
    if (session % 6 === 5) {
      const before = app.entries();
      app = loadApp(ROOT, { stored: before, seed: seed * 1000 + session, now, light: true });
      check(JSON.stringify(app.run("window.__drill.S.c")) === JSON.stringify(JSON.parse(before[KEY]).c), `session ${session}: cards changed across a reload`);
      stats.reboots++;
    }
    app.clock.set(now);
    const today = app.run("APP.day()");
    const previous = app.run("window.__drill.Q");
    app.run("APP.drill()");
    const started = app.run("window.__drill.Q") !== previous;

    let steps = 0;
    while (started && app.run("window.__drill.Q.q.length")) {
      if (++steps > 2000) {
        check(false, `session ${session}: the drill never finished`);
        break;
      }
      const { c, it, type } = app.run("window.__drill.cur");
      const id = c.id, again = !!it.again, phase = it.ph ?? 0;
      const was = saved();
      const before = was.c[id], counted = was.d[today] ?? [0, 0, 0];
      const step = before?.[0] ?? 0, missed = before?.[2] ?? 0;
      const right = chance() < 0.75;
      answer(app, right, { next: false });
      stats.answers++;
      active.add(today);

      const is = saved();
      const after = is.c[id], day = is.d[today];
      const at = `session ${session} ${id} (step ${step}, ${right ? "right" : "wrong"})`;
      check(day[0] === counted[0] + 1 && day[1] === counted[1] + (right ? 1 : 0), `${at}: the day's counts are off`);
      if (step === 0) {
        if (!right || phase === 1) check((after?.[0] ?? 0) === 0, `${at}: scheduled before it was answered twice`);
        else check(after?.[0] === 1 && after[1] === today + 1, `${at}: a new term should be due tomorrow`);
      } else if (again) {
        check(JSON.stringify(after) === JSON.stringify(before), `${at}: a same-day repeat changed the card`);
      } else if (!right) {
        check(after[0] === 1 && after[1] === today + 1 && after[2] === missed + 1, `${at}: should drop to step 1, due tomorrow`);
      } else {
        const to = after[0], fuzz = GAP[to] < 7 ? 0 : Math.round(GAP[to] * 0.1);
        check(to > step || (step === 7 && to === 7), `${at}: did not move up`);
        check(Math.abs(after[1] - today - GAP[to]) <= fuzz, `${at}: step ${to} is due in ${after[1] - today} days`);
        check(after[2] === missed, `${at}: a right answer changed the miss count`);
      }
      log({ session, today, id, type, right, card: after?.slice(0, 3) ?? null });

      // "say" questions grade and move on in one press, so there is nothing left to undo.
      const stays = type !== "say" && app.run("window.__drill.cur.done");
      if (stays && chance() < 0.06) {
        app.fire("undo", "click");
        stats.undos++;
        const restored = saved();
        check(JSON.stringify(card(restored, id)) === JSON.stringify(before?.slice(0, 3) ?? [0, 0, 0]), `${at}: undo did not restore the card`);
        check(JSON.stringify(restored.d[today]) === JSON.stringify(counted), `${at}: undo did not restore the counts`);
        log({ session, undo: id });
      } else if (stays) {
        app.press("after", { dataset: {}, id: "next" });
      }
    }
    if (started) {
      check(app.run("APP.plan().due.length") === 0, `session ${session}: reviews still waiting after a finished drill`);
      check((saved().d[today]?.[2] ?? 0) <= 15, `session ${session}: more new terms than the daily limit`);
    }
    let streak = 0;
    for (let d = active.has(today) ? today : today - 1; active.has(d); d--) streak++;
    check(app.run("APP.streak()") === streak, `session ${session}: streak is ${app.run("APP.streak()")}, expected ${streak}`);

    if (chance() < 0.5) {
      const { games } = app.run("APP");
      const c = games.call.CALLS[Math.floor(chance() * games.call.CALLS.length)];
      const best = app.run("APP").got("call", c.id)?.[0] ?? 0;
      games.call.open(c.id);
      stats.outages++;
      let minutes = 0, moves = 0;
      while (!games.call.snap().done && ++moves < 100) {
        const state = games.call.snap();
        const looks = [...c.looks.keys()].filter(i => ![...state.seen].includes(i));
        const fixes = [...c.fixes.keys()].filter(i => ![...state.tried].includes(i));
        const lookNow = looks.length > 0 && chance() < 0.6;
        const pool = lookNow ? looks : fixes;
        const i = pool[Math.floor(chance() * pool.length)];
        games.call.click({ dataset: lookNow ? { look: String(i) } : { fix: String(i) } });
        minutes += lookNow ? c.looks[i].min : c.fixes[i].min;
        const clock = games.call.snap().min;
        check(clock === minutes, `outage ${c.id}: clock is ${clock}, the moves add up to ${minutes}`);
        check(app.byId("cMin").textContent === minutes.toLocaleString("en-US"), `outage ${c.id}: the screen shows the wrong time`);
        check(Boolean(games.call.snap().done) === (!lookNow && !!c.fixes[i].ok), `outage ${c.id}: ended on the wrong move`);
        log({ session, outage: c.id, move: lookNow ? "look" : "fix", i, clock });
      }
      check(games.call.snap().done, `outage ${c.id}: never solved`);
      const result = app.run("APP").got("call", c.id);
      check(result?.[0] >= Math.max(1, best) && result[0] <= 3, `outage ${c.id}: best score went from ${best} to ${result?.[0]}`);
      log({ session, outage: c.id, result: result && [result[0], result[1], result[3]] });
    }
  }
  log({ storage: app.entries() });
  return { trace: trace.join("\n"), violations, stats };
}

if (process.argv[2] === "--trace") {
  process.stdout.write(simulate(Number(process.argv[3])).trace);
} else {
  const failures = [];
  const digests = new Set();
  let compared = 0;
  for (const seed of SEEDS) {
    const replay = promisify(execFile)(process.execPath, [SELF, "--trace", String(seed)], { maxBuffer: 1 << 28 });
    const first = simulate(seed);
    failures.push(...first.violations);
    const { stdout } = await replay;
    if (stdout !== first.trace) {
      const a = first.trace.split("\n"), b = stdout.split("\n");
      const line = a.findIndex((text, i) => text !== b[i]);
      failures.push(`seed ${seed}: replay differs at line ${line + 1}\n  first:  ${a[line]?.slice(0, 200)}\n  replay: ${b[line]?.slice(0, 200)}`);
    }
    compared++;
    const digest = createHash("sha256").update(first.trace).digest("hex");
    digests.add(digest);
    const { answers, undos, reboots, outages } = first.stats;
    if (!answers || !outages || !undos || !reboots) failures.push(`seed ${seed}: a state machine was not exercised (${JSON.stringify(first.stats)})`);
    console.log(`seed ${String(seed).padEnd(6)} ${answers} answers, ${undos} undos, ${reboots} reloads, ${outages} outages, ${first.trace.length} bytes, sha256 ${digest.slice(0, 16)}`);
  }
  if (!compared) failures.push("no seed was replayed");
  if (digests.size !== SEEDS.length) failures.push("different seeds gave the same trace, so the seed is not driving the run");
  if (failures.length) console.error(`\n${failures.join("\n")}`);
  console.log(`\n${compared} seeds replayed twice, ${failures.length} failures (${Math.round(performance.now() / 1000)} s)`);
  process.exitCode = failures.length ? 1 : 0;
}
