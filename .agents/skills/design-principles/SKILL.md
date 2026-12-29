---
name: design-principles
description: Tradeoffs and hard invariants for changing cloudrill. Read before editing app code or content.
---

# Design principles

## Hard invariants

Breaking one needs the owner's explicit yes.

- **Zero build.** Plain HTML, CSS and JavaScript. The file you edit is the file that
  ships. No framework, bundler, package or third-party script. Repo scripts use Node
  built-ins; only the browser smoke test uses Playwright, installed outside the repo.
- **Progress lives in the browser.** `localStorage`, with no account, backend or
  tracking. The `window.claude` branches belong to the owner's Claude-hosted version:
  keep them optional, and keep the public site complete without them.
- **Saved progress keeps working.** Card ids come from the term's wording, so renaming a
  term or a storage key silently resets real learners. Treat it as a migration.
- **The look and voice are the product.** Orange accent, Geist, dots, short plain
  sentences. Extend what is there; don't restyle it.
- **Content is accurate.** An analogy may simplify but never mislead. Prices, limits and
  dates go stale, so check them. If unsure, leave it out.
- **`main` stays linear and green.** Changes land through `scripts/merge-queue.mjs`, one
  writer at a time, with no merge commits.

## Tradeoffs

- Some repetition beats an abstraction or a tool that needs explaining.
- A smaller change in the existing style beats a tidy rewrite of dense code.
- `addon.json` is a packaged browser add-on with no generator in this repo. It shares
  card ids with the app. Don't hand-edit the encoded zip; ask the owner to rebuild it.
