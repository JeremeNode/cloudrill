#!/usr/bin/env node
// The one way changes reach main. Entries are replayed onto the remote tip in order (no merge
// commits), in batches of up to 3, or alone if they touch core files. The gate runs on the exact
// commit that will land. A red batch is bisected: the first bad entry bounces, the clean entries
// before it land, and the rest queue again. Anything the queue cannot judge lands nothing.
// Run: node scripts/merge-queue.mjs [--dry-run] [--remote origin] [--branch main] [--gate <script>] <ref>...
//      node scripts/merge-queue.mjs --self-test
// Exit: 0 everything landed, 1 something bounced, 2 aborted.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const BATCH = 3;
const CORE = /^(index\.html|play\.js|scripts\/|\.github\/)/;
const GATES = ["scripts/verify.mjs", "scripts/sim-determinism.mjs", "scripts/fault-inject.mjs"];
const GATE_TIMEOUT = 15 * 60_000;

function tryGit(cwd, ...args) {
  const run = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 26 });
  if (run.error) throw run.error;
  return { ok: run.status === 0, out: run.stdout.trim(), err: run.stderr.trim() };
}
function git(cwd, ...args) {
  const run = tryGit(cwd, ...args);
  if (!run.ok) throw new Error(`git ${args.join(" ")}: ${run.err || run.out}`);
  return run.out;
}

// Given that 0 entries pass and all `count` fail, finds the first entry that turns the gate red
// in ceil(log2 count) runs.
function bisect(count, passes) {
  let good = 0, bad = count;
  while (bad - good > 1) {
    const middle = (good + bad) >> 1;
    if (passes(middle)) good = middle;
    else bad = middle;
  }
  return good;
}

function mergeQueue({ repo, remote, branch, refs, gates, dryRun = false, log = console.log, beforeLand }) {
  const result = { code: 0, landed: [], bounced: [], batches: [], bisectRuns: [], verified: [], tip: null };
  const bounce = (entry, why) => {
    result.bounced.push(entry.ref);
    log(`bounce ${entry.ref}: ${why}`);
  };
  const lock = join(resolve(repo, git(repo, "rev-parse", "--git-common-dir")), "merge-queue.lock");
  try {
    writeFileSync(lock, String(process.pid), { flag: "wx" });
  } catch {
    log(`abort: another merge queue holds ${lock} (delete it only if no queue is running)`);
    return { ...result, code: 2 };
  }
  let work;
  try {
    if (!gates.length) throw new Error("no gate to run");
    if (!refs.length) throw new Error("nothing is queued");
    work = mkdtempSync(join(tmpdir(), "cloudrill-queue-"));
    const tree = join(work, "candidate");
    const fetchTip = () => {
      git(repo, "fetch", "--quiet", remote, branch);
      return git(repo, "rev-parse", "FETCH_HEAD");
    };
    let tip = fetchTip();
    git(repo, "worktree", "add", "--quiet", "--detach", tree, tip);
    const checkout = sha => {
      git(tree, "checkout", "--quiet", "--force", "--detach", sha);
      git(tree, "clean", "-qfdx");
    };

    // A gate that fails is a verdict on the commit. A gate that could not run is not.
    const passes = sha => {
      checkout(sha);
      for (const gate of gates) {
        const run = spawnSync(process.execPath, [resolve(tree, gate)], { cwd: tree, encoding: "utf8", timeout: GATE_TIMEOUT, maxBuffer: 1 << 26 });
        if (run.error || run.signal) throw new Error(`${gate} did not finish on ${sha}: ${run.error?.message ?? run.signal}`);
        if (git(tree, "rev-parse", "HEAD") !== sha || git(tree, "status", "--porcelain")) throw new Error(`${gate} changed the tree it was checking`);
        if (run.status !== 0) {
          log(`  red   ${sha.slice(0, 9)} ${gate} exited ${run.status}\n${`${run.stdout}${run.stderr}`.trim().split("\n").slice(-6).map(l => `        ${l}`).join("\n")}`);
          return false;
        }
      }
      result.verified.push(sha);
      log(`  green ${sha.slice(0, 9)} ${gates.join(", ")}`);
      return true;
    };

    const queue = refs.map(ref => {
      const sha = git(repo, "rev-parse", "--verify", `${ref}^{commit}`);
      // -z: git would otherwise quote an unusual name, and a quoted path no longer starts with scripts/.
      const files = git(repo, "diff", "--name-only", "--no-renames", "-z", `${tip}...${sha}`).split("\0").filter(Boolean);
      return { ref, sha, core: files.some(file => CORE.test(file)) };
    });

    while (queue.length) {
      const batch = [queue.shift()];
      while (!batch[0].core && batch.length < BATCH && queue.length && !queue[0].core) batch.push(queue.shift());

      checkout(tip);
      const stack = [];
      for (const entry of batch) {
        const before = git(tree, "rev-parse", "HEAD");
        const commits = git(repo, "rev-list", "--reverse", `${before}..${entry.sha}`).split("\n").filter(Boolean);
        if (!commits.length) bounce(entry, `nothing to land, ${branch} already has it`);
        else if (git(repo, "rev-list", "--merges", `${before}..${entry.sha}`)) bounce(entry, "it contains a merge commit; rebase it first");
        else {
          const pick = tryGit(tree, "cherry-pick", "--ff", ...commits);
          if (pick.ok) stack.push({ ...entry, head: git(tree, "rev-parse", "HEAD") });
          else {
            tryGit(tree, "cherry-pick", "--abort");
            checkout(before);
            bounce(entry, `it does not apply cleanly: ${(pick.err || pick.out).split("\n")[0]}`);
          }
        }
      }
      if (!stack.length) continue;
      result.batches.push(stack.map(e => e.ref));
      log(`batch ${result.batches.length}: ${stack.map(e => e.ref).join(", ")}${stack[0].core ? " (core, solo)" : ""}`);

      let clean = stack.length;
      if (!passes(stack.at(-1).head)) {
        if (!passes(tip)) throw new Error(`${branch} itself fails the gate at ${tip}; fix it before queueing`);
        let runs = 0;
        clean = bisect(stack.length, n => (runs++, passes(stack[n - 1].head)));
        result.bisectRuns.push({ size: stack.length, runs });
        bounce(stack[clean], "it turns the gate red");
        queue.unshift(...stack.slice(clean + 1).map(({ head, ...entry }) => entry));
      }
      if (!clean) continue;

      const head = stack[clean - 1].head;
      if (!result.verified.includes(head)) throw new Error(`${head} was never verified`);
      if (!tryGit(repo, "merge-base", "--is-ancestor", tip, head).ok) throw new Error(`${head} does not descend from ${branch}`);
      if (git(repo, "rev-list", "--merges", `${tip}..${head}`)) throw new Error(`${head} would add a merge commit`);
      if (!dryRun) {
        beforeLand?.();
        const push = tryGit(repo, "push", "--quiet", `--force-with-lease=refs/heads/${branch}:${tip}`, remote, `${head}:refs/heads/${branch}`);
        if (!push.ok) throw new Error(`push refused, so ${branch} moved or is protected: ${push.err.split("\n").slice(-3).join(" ")}`);
      }
      log(`${dryRun ? "would land" : "landed"} ${stack.slice(0, clean).map(e => e.ref).join(", ")} at ${head}`);
      result.landed.push(...stack.slice(0, clean).map(e => e.ref));
      tip = head;
    }
    result.tip = tip;
    result.code = result.bounced.length ? 1 : 0;
  } catch (error) {
    log(`abort: ${error.message}`);
    result.code = 2;
  } finally {
    if (work) {
      tryGit(repo, "worktree", "remove", "--force", join(work, "candidate"));
      rmSync(work, { recursive: true, force: true, maxRetries: 5 });
      tryGit(repo, "worktree", "prune");
    }
    rmSync(lock, { force: true });
  }
  return result;
}

function selfTest() {
  const root = mkdtempSync(join(tmpdir(), "cloudrill-queue-test-"));
  // Keep the user's signing, hooks and line-ending settings out of the throwaway repositories.
  const config = join(root, "gitconfig");
  writeFileSync(config, "[user]\n\tname = Queue Test\n\temail = queue@example.invalid\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n\tfsmonitor = false\n\thooksPath = no-hooks\n[init]\n\tdefaultBranch = main\n");
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"]) delete process.env[name];
  Object.assign(process.env, { GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: "1" });

  let checks = 0, failures = 0, repos = 0;
  const check = (condition, what) => {
    checks++;
    if (!condition) failures++;
    console.log(`${condition ? "ok  " : "FAIL"} ${what}`);
  };
  const GATE = `import { readdirSync, readFileSync } from "node:fs";
for (const f of readdirSync(".")) if (f.endsWith(".txt") && readFileSync(f, "utf8").includes("BROKEN")) { console.log(f + " is broken"); process.exit(1); }
`;

  const fixture = () => {
    const base = join(root, `case-${++repos}`);
    const bare = join(base, "remote.git"), repo = join(base, "work");
    mkdirSync(base);
    git(base, "init", "--quiet", "--bare", "-b", "main", bare);
    git(base, "init", "--quiet", "-b", "main", repo);
    const commit = (files, message) => {
      for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(join(repo, name)), { recursive: true });
        writeFileSync(join(repo, name), text);
      }
      git(repo, "add", "-A");
      git(repo, "commit", "--quiet", "-m", message);
    };
    commit({ "gate.mjs": GATE, "base.txt": "fine\n" }, "base");
    git(repo, "remote", "add", "origin", bare);
    git(repo, "push", "--quiet", "origin", "main");
    const branch = (name, files, from = "main") => {
      git(repo, "switch", "--quiet", "-c", name, from);
      commit(files, name);
      git(repo, "switch", "--quiet", "main");
      return name;
    };
    const main = () => git(bare, "rev-parse", "main");
    const added = from => Number(git(bare, "rev-list", "--count", `${from}..main`));
    const merges = () => git(bare, "rev-list", "--merges", "main");
    const files = () => git(bare, "ls-tree", "--name-only", "main").split("\n");
    const queue = (refs, options) => mergeQueue({ repo, remote: "origin", branch: "main", refs, gates: ["gate.mjs"], log: () => {}, ...options });
    return { repo, bare, commit, branch, main, added, merges, files, queue };
  };

  try {
    for (let bad = 0; bad < BATCH; bad++) {
      const f = fixture(), start = f.main();
      const refs = [0, 1, 2].map(i => f.branch(`change-${i}`, { [`change-${i}.txt`]: i === bad ? "BROKEN\n" : "fine\n" }));
      const out = f.queue(refs);
      const clean = refs.filter((_, i) => i !== bad);
      check(out.code === 1 && out.bounced.join() === refs[bad], `bad commit ${bad + 1} of 3: only it bounces (bounced: ${out.bounced.join() || "none"})`);
      check(out.landed.join() === clean.join() && clean.every(r => f.files().includes(`${r}.txt`)) && !f.files().includes(`${refs[bad]}.txt`), `bad commit ${bad + 1} of 3: the 2 clean commits land`);
      check(f.added(start) === 2 && f.merges() === "", `bad commit ${bad + 1} of 3: main gains 2 commits, linear, no merge commit`);
      check(out.verified.includes(f.main()), `bad commit ${bad + 1} of 3: the commit on main is one the gate passed`);
      check(out.bisectRuns.length > 0 && out.bisectRuns.every(b => b.runs <= Math.ceil(Math.log2(b.size))), `bad commit ${bad + 1} of 3: bisect stays within ceil(log2 n) runs`);
    }

    const widest = Math.max(...Array.from({ length: 1024 }, (_, first) => {
      let runs = 0;
      const found = bisect(1024, n => (runs++, n <= first));
      return found === first ? runs : Infinity;
    }));
    check(widest === 10, `bisect finds any of 1024 entries in at most ${widest} runs`);

    {
      const f = fixture(), start = f.main();
      const out = f.queue([f.branch("a", { "a.txt": "a\n" }), f.branch("core", { "index.html": "core\n" }), f.branch("b", { "b.txt": "b\n" })]);
      check(out.code === 0 && JSON.stringify(out.batches) === '[["a"],["core"],["b"]]' && f.added(start) === 3, "a core change is batched alone");
    }
    {
      const f = fixture();
      const out = f.queue([f.branch("a", { "a.txt": "a\n" }), f.branch("accent", { "scripts/é.mjs": "core\n" })], { dryRun: true });
      check(JSON.stringify(out.batches) === '[["a"],["accent"]]', "a core file whose name git would quote is still batched alone");
    }
    {
      const f = fixture(), start = f.main();
      const out = f.queue(["a", "b", "c", "d"].map(n => f.branch(n, { [`${n}.txt`]: "fine\n" })));
      check(out.code === 0 && JSON.stringify(out.batches) === '[["a","b","c"],["d"]]' && f.added(start) === 4, "batches hold at most 3 entries");
    }
    {
      const f = fixture(), start = f.main();
      f.branch("side", { "side.txt": "side\n" });
      f.branch("merged", { "merged.txt": "m\n" });
      git(f.repo, "switch", "--quiet", "merged");
      git(f.repo, "merge", "--quiet", "--no-ff", "-m", "merge side", "side");
      git(f.repo, "switch", "--quiet", "main");
      const out = f.queue(["merged"]);
      check(out.code === 1 && out.bounced.join() === "merged" && f.added(start) === 0, "an entry containing a merge commit bounces");
    }
    {
      const f = fixture(), start = f.main();
      const out = f.queue([f.branch("first", { "base.txt": "first\n" }), f.branch("second", { "base.txt": "second\n" })]);
      check(out.code === 1 && out.landed.join() === "first" && out.bounced.join() === "second" && f.added(start) === 1, "a conflicting entry bounces and the rest land");
    }
    {
      const f = fixture();
      const change = f.branch("change", { "change.txt": "fine\n" });
      f.commit({ "base.txt": "BROKEN\n" }, "break main");
      git(f.repo, "push", "--quiet", "origin", "main");
      const start = f.main();
      const out = f.queue([change]);
      check(out.code === 2 && out.landed.length === 0 && out.bounced.length === 0 && f.main() === start, "a red main aborts the queue and blames no entry");
    }
    {
      const f = fixture(), start = f.main();
      const change = f.branch("change", { "change.txt": "fine\n" });
      const out = f.queue([change], { dryRun: true });
      check(out.code === 0 && out.landed.join() === "change" && f.main() === start, "a dry run verifies but leaves main where it was");
      check(!existsSync(join(f.repo, ".git", "merge-queue.lock")) && git(f.repo, "worktree", "list").split("\n").length === 1, "no lock or worktree is left behind");
    }
    {
      const f = fixture();
      const change = f.branch("change", { "change.txt": "fine\n" });
      let moved;
      const out = f.queue([change], {
        beforeLand: () => {
          f.commit({ "other.txt": "someone else\n" }, "outside the queue");
          git(f.repo, "push", "--quiet", "origin", "main");
          moved = f.main();
        },
      });
      check(out.code === 2 && f.main() === moved, "a push that races the queue makes it abort without overwriting");
    }
    {
      const f = fixture(), start = f.main();
      const out = f.queue([f.branch("change", { "change.txt": "fine\n" })], { gates: [] });
      check(out.code === 2 && f.main() === start, "a queue with no gate lands nothing");
    }
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
  if (!checks) failures++;
  console.log(`\n${checks} checks, ${failures} failures`);
  return failures;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "self-test": { type: "boolean" },
    "dry-run": { type: "boolean" },
    remote: { type: "string", default: "origin" },
    branch: { type: "string", default: "main" },
    gate: { type: "string", multiple: true },
  },
});

if (values["self-test"]) {
  process.exitCode = selfTest() ? 1 : 0;
} else if (!positionals.length) {
  console.error("usage: node scripts/merge-queue.mjs [--dry-run] [--remote origin] [--branch main] [--gate <script>] <ref>...");
  process.exitCode = 2;
} else {
  const repo = git(dirname(fileURLToPath(import.meta.url)), "rev-parse", "--show-toplevel");
  const out = mergeQueue({ repo, remote: values.remote, branch: values.branch, refs: positionals, gates: values.gate ?? GATES, dryRun: values["dry-run"] });
  console.log(`\n${out.landed.length} ${values["dry-run"] ? "would land" : "landed"}, ${out.bounced.length} bounced${out.code === 2 ? ", aborted" : ""}`);
  process.exitCode = out.code;
}
