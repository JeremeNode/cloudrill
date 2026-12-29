#!/usr/bin/env node
// Interleaved benchmark gate. A is the base commit, B is the working tree. Runs alternate A B B A,
// so drift on a shared machine hits both sides alike.
// Run: node scripts/bench-abba.mjs [--base <ref>]     (default: BENCH_BASE, else the fork point from main)
//      node scripts/bench-abba.mjs --self-test
import { spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadApp } from "./lib/app.mjs";

const SELF = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(SELF), "..");

// A metric fails only when it is both proportionally and noticeably worse.
const SUITES = {
  load: { blocks: 8, ms: { ratio: 1.25, floor: 50 }, mb: { ratio: 1.15, floor: 8 } },
  verify: { blocks: 4, ms: { ratio: 1.5, floor: 500 }, mb: { ratio: 1.25, floor: 16 } },
};
const REPORT_RSS = "data:text/javascript,process.on('exit',()=>process.stderr.write('\\n@maxrss '+process.resourceUsage().maxRSS+'\\n'))";


function exec(command, args) {
  const run = spawnSync(command, args, { encoding: "utf8", timeout: 180_000, maxBuffer: 1 << 26 });
  if (run.error || run.status !== 0) throw new Error(`${command} ${args.join(" ")} failed (${run.error?.message ?? `exit ${run.status ?? run.signal}`})\n${run.stderr ?? ""}${run.stdout ?? ""}`);
  return run;
}
const git = (...args) => exec("git", args).stdout.trim();

const measure = {
  load: root => JSON.parse(exec(process.execPath, [SELF, "--worker", root]).stdout),
  verify: root => {
    const start = performance.now();
    const run = exec(process.execPath, ["--import", REPORT_RSS, join(root, "scripts", "verify.mjs")]);
    const rss = run.stderr.match(/@maxrss (\d+)/);
    if (!rss) throw new Error("verify.mjs did not report its memory use");
    return { ms: performance.now() - start, mb: Number(rss[1]) / 1024 };
  },
};

const median = values => {
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

function compare(a, b, names) {
  const rows = [], regressions = [];
  for (const name of names) {
    const { blocks, ...limits } = SUITES[name];
    measure[name](a), measure[name](b); // warm the file cache for both sides
    const samples = [];
    for (let i = 0; i < blocks; i++) {
      const a1 = measure[name](a), b1 = measure[name](b), b2 = measure[name](b), a2 = measure[name](a);
      samples.push({ a: [a1, a2], b: [b1, b2] });
    }
    for (const [unit, limit] of Object.entries(limits)) {
      const ratio = median(samples.map(s => (s.b[0][unit] + s.b[1][unit]) / (s.a[0][unit] + s.a[1][unit])));
      const base = median(samples.flatMap(s => s.a.map(r => r[unit])));
      const head = median(samples.flatMap(s => s.b.map(r => r[unit])));
      const regressed = ratio > limit.ratio && head - base > limit.floor;
      const label = `${name} ${unit === "ms" ? "time" : "peak RSS"}`;
      const unitName = unit === "ms" ? "ms" : "MB";
      rows.push(`${regressed ? "FAIL" : "ok  "} ${label.padEnd(16)} A ${base.toFixed(1)} ${unitName}, B ${head.toFixed(1)} ${unitName}, ratio ${ratio.toFixed(3)} (limit ${limit.ratio} and +${limit.floor} ${unitName}), ${blocks} ABBA blocks`);
      if (regressed) regressions.push(label);
    }
  }
  return { rows, regressions };
}

function copy(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name.startsWith(".")) continue;
    const source = join(from, name), stat = statSync(source);
    if (stat.isDirectory()) copy(source, join(to, name));
    else copyFileSync(source, join(to, name));
  }
}

function selfTest(work) {
  const plant = (name, code) => {
    const root = join(work, name);
    copy(ROOT, root);
    if (code) appendFileSync(join(root, "board.js"), `\n${code}\n`);
    return root;
  };
  const clean = plant("clean");
  const cases = [
    ["an identical tree", plant("same"), []],
    ["a 600 ms stall at load", plant("slow", "for(const end=Date.now()+600;Date.now()<end;);"), ["load time"]],
    ["64 MB held after load", plant("heavy", "globalThis.__held=new Array(8e6).fill(1.5);"), ["load peak RSS"]],
  ];
  let failures = 0;
  for (const [name, root, expected] of cases) {
    const { rows, regressions } = compare(clean, root, ["load"]);
    const passed = expected.length ? expected.every(label => regressions.includes(label)) : regressions.length === 0;
    if (!passed) failures++;
    console.log(`${passed ? "ok  " : "FAIL"} self-test: ${name} ${expected.length ? "is rejected" : "passes"}`);
    for (const row of rows) console.log(`       ${row}`);
  }
  console.log(`\n${cases.length} self-test cases, ${failures} failures`);
  return failures;
}

function baseCommit() {
  const flag = process.argv.indexOf("--base");
  const asked = flag > 0 ? process.argv[flag + 1] : process.env.BENCH_BASE;
  if (flag > 0 && !asked) throw new Error("--base needs a ref");
  const resolveRef = ref => git("-C", ROOT, "rev-parse", "--verify", `${ref}^{commit}`);
  if (asked && !/^0+$/.test(asked)) return resolveRef(asked);
  const fork = git("-C", ROOT, "merge-base", "origin/main", "HEAD");
  return fork === resolveRef("HEAD") ? resolveRef("HEAD^1") : fork;
}

function gate() {
  const work = mkdtempSync(join(tmpdir(), "cloudrill-bench-"));
  try {
    if (process.argv.includes("--self-test")) {
      process.exitCode = selfTest(work) ? 1 : 0;
    } else {
      const base = baseCommit();
      const tree = join(work, "base");
      git("-c", "core.autocrlf=false", "clone", "--quiet", "--shared", "--no-checkout", ROOT, tree);
      git("-C", tree, "-c", "core.autocrlf=false", "checkout", "--quiet", "--detach", base);
      console.log(`A = ${base}\nB = working tree at ${git("-C", ROOT, "rev-parse", "HEAD")}\n`);
      const { rows, regressions } = compare(tree, ROOT, Object.keys(SUITES));
      console.log(rows.join("\n"));
      console.log(`\n${rows.length} metrics, ${regressions.length} regressions${regressions.length ? `: ${regressions.join(", ")}` : ""} (${Math.round(performance.now() / 1000)} s)`);
      process.exitCode = rows.length && !regressions.length ? 0 : 1;
    }
  } catch (error) {
    console.error(`bench-abba failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5 });
  }
}

if (process.argv[2] === "--worker") {
  loadApp(process.argv[3]);
  console.log(JSON.stringify({ ms: performance.now(), mb: process.resourceUsage().maxRSS / 1024 }));
} else {
  gate();
}
