#!/usr/bin/env node
// Plants real bugs in throwaway copies of the app and requires verify.mjs to catch every one.
// Run: node scripts/fault-inject.mjs
import { spawn } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, copyFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Each mutant is one plausible mistake. `section` is the verify.mjs section that must report it,
// so a mutant killed by an unrelated crash does not count.
const mutant = (section, name, file, find, plant) => ({ section, name, file, find, plant });
const MUTANTS = [
  mutant("scheduling", "a review interval is shortened", "index.html", "GAP=[0,1,3,7,14,30,90,180]", "GAP=[0,1,2,7,14,30,90,180]"),
  mutant("scheduling", "a wrong answer keeps the card's step", "index.html", "else{put(it.id,1,t+1,r[2]+1);back(", "else{put(it.id,s,t+1,r[2]+1);back("),
  mutant("scheduling", "a miss is not counted", "index.html", "put(it.id,1,t+1,r[2]+1);back(", "put(it.id,1,t+1,r[2]);back("),
  mutant("scheduling", "a new term is scheduled after one answer", "index.html", "else if(it.ph===1){back(", "else if(it.ph===0){back("),
  mutant("scheduling", "the study day starts at midnight", "index.html", "new Date(Date.now()-4*36e5)", "new Date(Date.now())"),
  mutant("scheduling", "undo keeps the graded card", "index.html", "function rewind(){S.c[last.id]=[", "function rewind(){S.c[last.id]||=["),
  mutant("scheduling", "the streak skips days", "index.html", "while((S.d[t]||[0])[0]){n++;t--}", "while((S.d[t]||[0])[0]){n++;t-=2}"),
  mutant("logic", "any typed answer is accepted", "index.html", "for(const w of c.ok)if(lev(v,w)<=", "return true;for(const w of c.ok)if(lev(v,w)<="),
  mutant("logic", "ambiguous wrong options are offered", "index.html", "const no=new Set([c.id,...c.clash])", "const no=new Set([c.id])"),
  mutant("logic", "a review backlog never pauses new terms", "index.html", "extra||(due.length>=HEAVY?0:", "extra||(false?0:"),
  mutant("logic", "the saved-progress key is renamed", "index.html", 'const KEY="cloud-terms-drill";', 'const KEY="cloud-terms-drill-v2";'),
  mutant("outage clock", "a clue costs no time", "oncall.js", "C.min+=c.looks[i].min;C.seen.push(i)", "C.min+=0;C.seen.push(i)"),
  mutant("outage clock", "a wrong fix costs no time", "oncall.js", "C.min+=f.min;C.tried.push(i);", "C.min+=f.ok?f.min:0;C.tried.push(i);"),
  mutant("outage clock", "a slow run still earns three stars", "oncall.js", "s.min<=c.par?3:", "s.min<=c.par*9?3:"),
  mutant("spot scoring", "every solved drill earns three stars", "spot.js", "P.tries===0?3:P.tries<3?2:1", "3"),
  mutant("terms", "two terms share a name", "index.html", '[9,"FinOps","Reading the bill"', '[9,"Egress","Reading the bill"'),
  mutant("terms", "a term loses its explanation", "explanations.js", '"nat-gateway":', '"nat-gatway":'),
  mutant("drills", "a drill marks a line that does not exist", "spot.js", '[5],"`0.0.0.0/0` means', '[50],"`0.0.0.0/0` means'),
  mutant("outages", "an outage cause is not on its map", "oncall.js", '"Database","Payment company"],cause:"Checkout app"', '"Database","Payment company"],cause:"Checkout"'),
  mutant("lessons", "a lesson links a node that was never drawn", "lessons.js", '["link","p","a"],["run","p"]', '["link","p","z"],["run","p"]'),
  mutant("stated counts", "the README overstates the drills", "README.md", "18 find-the-mistake drills", "19 find-the-mistake drills"),
  mutant("assets", "a script name has the wrong case", "index.html", '<script src="board.js">', '<script src="Board.js">'),
  mutant("skills", "a skill name stops matching its folder", ".agents/skills/code-review/SKILL.md", "name: code-review", "name: review"),
];

// Symlinks are written the way git checks them out without symlink support, so this needs no
// special permission on Windows.
function copy(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name === ".git" || name === "node_modules") continue;
    const source = join(from, name), target = join(to, name), stat = lstatSync(source);
    if (stat.isDirectory()) copy(source, target);
    else if (stat.isSymbolicLink()) writeFileSync(target, readlinkSync(source).split("\\").join("/"));
    else copyFileSync(source, target);
  }
}

const verify = root => new Promise(done => {
  const child = spawn(process.execPath, [join(root, "scripts", "verify.mjs")], { cwd: root, timeout: 120_000 });
  let output = "";
  child.stdout.on("data", d => (output += d));
  child.stderr.on("data", d => (output += d));
  child.on("error", error => done({ code: null, output: String(error) }));
  child.on("close", code => done({ code, output }));
});

const work = mkdtempSync(join(tmpdir(), "cloudrill-mutants-"));
const survivors = [];
let killed = 0;
try {
  copy(ROOT, join(work, "clean"));
  const clean = await verify(join(work, "clean"));
  if (clean.code !== 0) throw new Error(`the unmodified copy does not pass verify.mjs, so no kill would mean anything:\n${clean.output}`);
  console.log("ok   control: the unmodified copy passes");

  let next = 0;
  const worker = async () => {
    while (next < MUTANTS.length) {
      const index = next++, { section, name, file, find, plant } = MUTANTS[index];
      const root = join(work, String(index));
      copy(ROOT, root);
      const source = readFileSync(join(root, file), "utf8");
      const found = source.split(find).length - 1;
      if (found !== 1) {
        survivors.push(`${name}: its target text is in ${file} ${found} times, not once; update the mutant`);
        continue;
      }
      writeFileSync(join(root, file), source.replace(find, () => plant));
      const { code, output } = await verify(root);
      rmSync(root, { recursive: true, force: true, maxRetries: 5 });
      if (code === 1 && output.includes(`[${section}]`)) {
        killed++;
        console.log(`ok   killed by ${section}: ${name}`);
      } else {
        const why = code === 0 ? "verify.mjs passed" : `verify.mjs exited ${code} without a [${section}] failure`;
        survivors.push(`${name} (${file}): ${why}\n${output.split("\n").slice(-12).join("\n")}`);
        console.log(`FAIL survived: ${name}`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
} catch (error) {
  survivors.push(error.message);
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}

if (MUTANTS.length === 0 || killed + survivors.length === 0) survivors.push("no mutant was run");
if (survivors.length) console.error(`\n${survivors.join("\n\n")}`);
console.log(`\n${killed} of ${MUTANTS.length} mutants killed, ${survivors.length} failures (${Math.round(performance.now() / 1000)} s)`);
process.exitCode = survivors.length ? 1 : 0;
