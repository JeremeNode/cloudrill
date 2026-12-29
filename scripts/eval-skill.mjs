#!/usr/bin/env node
// Blinded A/B evaluation of an edit to a skill file.
// Run: node scripts/eval-skill.mjs --skill <name> --candidate <file> --cases <cases.json> --run <runner> --judge <judge>
//                                  [--baseline <file>] [--trials 3] [--seed <n>] [--ledger <file>]
//      node scripts/eval-skill.mjs --self-test
// cases.json: [{ "id": "...", "task": "...", "rubric": "..." }]
// runner: a Node script. Reads {"skill","task"} on stdin, prints the agent's answer.
// judge:  a Node script. Reads {"task","rubric","X","Y"} on stdin, prints {"winner":"X"|"Y"|"tie"}.
//         It never learns which answer came from which file.
// A change that only removes lines is an ablation: accepted if no case gets worse. Any other change
// must also win. Every verdict is appended to the ledger.
// Exit: 0 accepted, 1 rejected, 2 could not judge.
import { spawnSync } from "node:child_process";
import { createHash, randomInt } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const SELF = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(SELF), "..");

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ask(script, input) {
  const run = spawnSync(process.execPath, [script], { input: JSON.stringify(input), encoding: "utf8", timeout: 10 * 60_000, maxBuffer: 1 << 26 });
  if (run.error || run.status !== 0) throw new Error(`${script} failed (${run.error?.message ?? `exit ${run.status ?? run.signal}`}) ${run.stderr ?? ""}`);
  if (!run.stdout.trim()) throw new Error(`${script} printed nothing`);
  return run.stdout;
}

const lines = text => text.split("\n").map(line => line.trimEnd());
const onlyRemoves = (from, to) => {
  let at = 0;
  return to.every(line => (at = from.indexOf(line, at) + 1) > 0);
};
const without = (from, to) => {
  const rest = [...to];
  return from.filter(line => {
    const i = rest.indexOf(line);
    if (i < 0) return true;
    rest.splice(i, 1);
    return false;
  });
};
const sha256 = text => createHash("sha256").update(text).digest("hex");

function evaluate({ skill, baseline, candidate, cases, run, judge, trials, seed, ledger }) {
  const text = path => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
  const arms = { baseline: text(baseline), candidate: text(candidate) };
  if (arms.baseline === arms.candidate) throw new Error("the candidate is identical to the baseline");
  const list = JSON.parse(text(cases));
  if (!Array.isArray(list) || !list.length) throw new Error("there is no case to run");
  if (list.some(c => !c.id || !c.task) || new Set(list.map(c => c.id)).size !== list.length) throw new Error("every case needs a unique id and a task");
  if (!Number.isInteger(trials) || trials < 1 || !Number.isInteger(seed)) throw new Error("--trials must be a positive integer and --seed an integer");

  const chance = random(seed);
  const results = list.map(({ id, task, rubric = "" }) => {
    const score = { id, wins: 0, losses: 0, ties: 0, labels: [] };
    for (let trial = 0; trial < trials; trial++) {
      const x = chance() < 0.5 ? "candidate" : "baseline";
      const y = x === "candidate" ? "baseline" : "candidate";
      const [X, Y] = [x, y].map(arm => ask(run, { skill: arms[arm], task }));
      const { winner } = JSON.parse(ask(judge, { task, rubric, X, Y }));
      if (!["X", "Y", "tie"].includes(winner)) throw new Error(`the judge answered ${JSON.stringify(winner)}, not "X", "Y" or "tie"`);
      const arm = winner === "tie" ? null : winner === "X" ? x : y;
      score[arm === null ? "ties" : arm === "candidate" ? "wins" : "losses"]++;
      score.labels.push(x === "candidate" ? "X" : "Y");
    }
    return score;
  });

  const before = lines(arms.baseline), after = lines(arms.candidate);
  const ablation = onlyRemoves(before, after);
  const regressed = results.filter(r => r.losses > r.wins).map(r => r.id);
  const lift = results.reduce((sum, r) => sum + r.wins - r.losses, 0);
  const verdict = !regressed.length && (ablation || lift > 0) ? "accept" : "reject";
  const record = {
    time: new Date().toISOString(),
    skill,
    kind: ablation ? "ablation" : "edit",
    verdict,
    lift,
    regressed,
    removed: without(before, after),
    added: without(after, before),
    baselineSha256: sha256(arms.baseline),
    candidateSha256: sha256(arms.candidate),
    seed,
    trials,
    cases: results,
  };
  mkdirSync(dirname(ledger), { recursive: true });
  appendFileSync(ledger, `${JSON.stringify(record)}\n`);
  return record;
}

function selfTest() {
  const work = mkdtempSync(join(tmpdir(), "cloudrill-eval-"));
  let checks = 0, failures = 0;
  const check = (condition, what) => {
    checks++;
    if (!condition) failures++;
    console.log(`${condition ? "ok  " : "FAIL"} ${what}`);
  };
  try {
    const write = (name, content) => {
      const path = join(work, name);
      writeFileSync(path, content);
      return path;
    };
    const stdin = 'import { readFileSync } from "node:fs";\nconst input = JSON.parse(readFileSync(0, "utf8"));\n';
    // A stand-in agent: it does a thing exactly when its skill says to.
    const runner = write("run.mjs", `${stdin}if (Object.keys(input).sort().join() !== "skill,task") process.exit(1);
console.log([...input.skill.matchAll(/^- Always (\\w+)/gm)].map(m => m[1]).join(" ") || "nothing");`);
    const judge = write("judge.mjs", `${stdin}if (Object.keys(input).sort().join() !== "X,Y,rubric,task") process.exit(1);
const score = out => input.rubric.split(" ").filter(word => out.split(/\\s+/).includes(word)).length;
const x = score(input.X), y = score(input.Y);
console.log(JSON.stringify({ winner: x === y ? "tie" : x > y ? "X" : "Y" }));`);
    const cases = write("cases.json", JSON.stringify([{ id: "facts", task: "review a content change", rubric: "verify" }, { id: "sha", task: "review a commit", rubric: "pin" }]));
    const skill = (...rules) => `# Skill\n${rules.map(r => `- Always ${r}.`).join("\n")}\n`;
    const baseline = write("base.md", skill("verify", "hum"));
    const ledger = join(work, "ledger", "ledger.jsonl");
    const trial = (candidate, extra = {}) =>
      evaluate({ skill: "demo", baseline, candidate: write("candidate.md", candidate), cases, run: runner, judge, trials: 4, seed: 7, ledger, ...extra });

    const better = trial(skill("verify", "hum", "pin"));
    check(better.verdict === "accept" && better.kind === "edit" && better.lift === 4, "an edit that wins a case is accepted");
    const labels = new Set(better.cases.flatMap(c => c.labels));
    check(labels.has("X") && labels.has("Y"), "the candidate is shown under both labels, so the label carries no information");
    const worse = trial(skill("hum", "pin"));
    check(worse.verdict === "reject" && worse.regressed.join() === "facts", "an edit that loses a case is rejected, even if it wins another");
    const idle = trial(skill("verify", "hum", "whistle"));
    check(idle.verdict === "reject" && idle.lift === 0, "an addition with no lift is rejected");
    const dead = trial(skill("verify"));
    check(dead.verdict === "accept" && dead.kind === "ablation" && dead.removed.join() === "- Always hum.", "cutting a rule that changes nothing is accepted and recorded");
    const needed = trial(skill("hum"));
    check(needed.verdict === "reject" && needed.kind === "ablation", "cutting a load-bearing rule is rejected");

    const recorded = readFileSync(ledger, "utf8").trim().split("\n").map(JSON.parse);
    check(recorded.length === 5 && recorded.filter(r => r.kind === "ablation").length === 2, "every verdict lands in the ledger");
    check(JSON.stringify(trial(skill("verify", "hum", "pin")).cases) === JSON.stringify(better.cases), "the same seed gives the same labeling");

    const cli = (...extra) => spawnSync(process.execPath, [SELF, "--skill", "demo", "--baseline", baseline, "--run", runner, "--ledger", join(work, "cli.jsonl"), "--seed", "7", ...extra], { encoding: "utf8" }).status;
    const good = write("good.md", skill("verify", "hum", "pin"));
    check(cli("--candidate", good, "--judge", judge, "--cases", cases) === 0, "the command line exits 0 on accept");
    check(cli("--candidate", write("bad.md", skill("hum")), "--judge", judge, "--cases", cases) === 1, "the command line exits 1 on reject");
    const before = readFileSync(join(work, "cli.jsonl"), "utf8");
    check(cli("--candidate", good, "--judge", write("broken.mjs", "process.exit(3)"), "--cases", cases) === 2, "a broken judge gives exit 2");
    check(cli("--candidate", good, "--judge", write("vague.mjs", 'console.log(\'{"winner":"both"}\')'), "--cases", cases) === 2, "an unreadable verdict gives exit 2");
    check(cli("--candidate", good, "--judge", judge, "--cases", write("none.json", "[]")) === 2, "zero cases gives exit 2");
    check(cli("--candidate", baseline, "--judge", judge, "--cases", cases) === 2, "an unchanged file gives exit 2");
    check(readFileSync(join(work, "cli.jsonl"), "utf8") === before, "nothing is recorded without a verdict");
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5 });
  }
  if (!checks) failures++;
  console.log(`\n${checks} checks, ${failures} failures`);
  return failures;
}

try {
  const { values } = parseArgs({
    options: Object.fromEntries(["skill", "baseline", "candidate", "cases", "run", "judge", "trials", "seed", "ledger"].map(n => [n, { type: "string" }]).concat([["self-test", { type: "boolean" }]])),
  });
  if (values["self-test"]) {
    process.exitCode = selfTest() ? 1 : 0;
  } else {
    const missing = ["skill", "candidate", "cases", "run", "judge"].filter(n => !values[n]);
    if (missing.length) throw new Error(`missing --${missing.join(", --")}`);
    const baseline = values.baseline ?? join(ROOT, ".agents", "skills", values.skill, "SKILL.md");
    if (!existsSync(baseline)) throw new Error(`no baseline at ${baseline}; pass --baseline`);
    const record = evaluate({
      skill: values.skill,
      baseline,
      candidate: values.candidate,
      cases: values.cases,
      run: resolve(values.run),
      judge: resolve(values.judge),
      trials: Number(values.trials ?? 3),
      seed: Number(values.seed ?? randomInt(2 ** 31)),
      ledger: values.ledger ?? join(ROOT, ".agents", "evals", "ledger.jsonl"),
    });
    for (const c of record.cases) console.log(`${record.regressed.includes(c.id) ? "FAIL" : "ok  "} ${c.id}: ${c.wins} wins, ${c.losses} losses, ${c.ties} ties`);
    console.log(`\n${record.verdict}: ${record.kind}, lift ${record.lift}, ${record.cases.length} cases, ${record.trials} trials, seed ${record.seed}`);
    process.exitCode = record.verdict === "accept" ? 0 : 1;
  }
} catch (error) {
  console.error(`eval-skill: ${error.message}`);
  process.exitCode = 2;
}
