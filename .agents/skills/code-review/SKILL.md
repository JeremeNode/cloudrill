---
name: code-review
description: The bar for independently reviewing a cloudrill change. Read when reviewing a pull request.
---

# Code review

- **The reviewer did not build it.** Use a different model from the author's, with fresh
  context, or a different person. Self-review doesn't count.
- **Review an exact commit SHA** and name it in the verdict. Run checks on that SHA.
  A new push makes the verdict stale.
- **Audit each issue live** before raising it: reproduce it on that SHA. Check the open
  issues and earlier review threads this change touches, and say whether each still holds.
- **Check the facts yourself.** If a PR edits cloud engineering content
  (`explanations.js`, `spot.js`, `oncall.js`, `lessons.js`, `boss.js`, `addon.json`,
  `README.md`), verify every added or modified technical claim, config snippet and
  explanation against a primary source. Automated checks prove structure and logic,
  never truth.
- **Block only on** a real bug, a wrong fact, a broken invariant (see the
  `design-principles` skill), or a problem you reproduced live. Each blocker says how to
  see it.
- **No style nitpicks.** Preferences and possible refactors don't block, and are usually
  not worth writing down.
- **One or two rounds.** If it is still disputed after two, stop and give the owner the
  disagreement to decide.

`verify.mjs` passing is where review starts. Spend the effort on what it can't see: is
the content true, does it still behave and look right in a browser, and would a
returning learner lose anything?
