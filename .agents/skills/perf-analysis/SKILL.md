---
name: perf-analysis
description: How to decide whether something got slower or heavier. Read before claiming a speed or memory change, or when the benchmark gate fails.
---

# Performance analysis

- **Read live counters**, not intuition: wall time and peak memory from a fresh process,
  or the browser's own performance entries. Estimates from reading code don't count.
- **Compare two builds in interleaved ABBA order** (base, candidate, candidate, base) on
  one machine, so drift and a warming cache hit both alike. `scripts/bench-abba.mjs` does
  this. Numbers from two different machines or two different hours don't compare.
- **Report medians with the sample count**, both builds, and the machine.
- **A change inside the noise is no change.** Run base against itself to see how big the
  noise is before explaining a difference.
- **Don't widen a threshold to get green.** Find what got slower, or say why the cost is
  worth paying and let the owner decide.
