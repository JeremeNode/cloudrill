---
name: code-review
description: The bar for independently reviewing a cloudrill change. Read when reviewing a pull request.
---

# Code review

- **The reviewer did not build it.** Use a different person, or an agent with fresh
  context. Self-review doesn't count.
- **Review an exact commit SHA** and name it in the verdict. Run checks on that SHA.
  A new push makes the verdict stale.
- **Block only on** a real bug, a broken invariant (see the `design-principles` skill), or a
  problem you reproduced live. Each blocker says how to see it.
- **No style nitpicks.** Preferences and possible refactors don't block, and are usually
  not worth writing down.
- **One or two rounds.** If it is still disputed after two, stop and give the owner the
  disagreement to decide.

`verify.mjs` passing is where review starts. Spend the effort on what it can't see: is
the content true, does it still behave and look right in a browser, and would a
returning learner lose anything?
