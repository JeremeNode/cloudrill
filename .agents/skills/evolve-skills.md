---
name: evolve-skills
description: When to add, change or delete a skill file. Read before editing anything in .agents/skills.
---

# Evolving these skills

- **Edit only from real friction**: a mistake, a correction or a stall that happened.
  Name it in the commit or PR. No rules for imagined problems.
- **Test that the edit helps.** Retry the task, or one like it, and see whether the new
  wording changes the outcome.
- **Delete rules with zero lift.** If behavior is the same without a line, cut it.
- **Prefer a check to a sentence.** Anything mechanical goes into `scripts/verify.mjs`
  and comes out of the skills.
- Keep each file short enough to be read in full every time.
