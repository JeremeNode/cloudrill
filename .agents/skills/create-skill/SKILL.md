---
name: create-skill
description: When to add, change or delete a skill file, and how to prove the edit helps. Read before editing anything in .agents/skills.
---

# Creating and evolving skills

- **Edit only from real friction**: a mistake, a correction or a stall that happened.
  Name it in the commit or PR. No rules for imagined problems.
- **Prefer a check to a sentence.** Anything mechanical goes into `scripts/verify.mjs`
  and comes out of the skills.
- **Prove the edit with a blinded A/B run**: the old file against the new one, on tasks
  like the one that went wrong, judged without knowing which is which. Use
  `scripts/eval-skill.mjs`.
- **Ablate.** Cut a line and rerun. If behavior is the same without it, keep the cut and
  record it. A rule with zero lift is dead weight.
- Keep each file short enough to be read in full every time, with `name` and
  `description` frontmatter and a `.claude/skills/<name>` symlink.
