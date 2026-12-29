---
name: project-goals
description: What cloudrill is, what matters most, and what counts as verified. Read before planning a change.
---

# Project goals

cloudrill teaches cloud engineering to someone learning it, by making them use it:
config drills, outages, games and spaced repetition. Every idea starts in plain words
and then gets the technical version. It is a public static site on GitHub Pages.

## Priority order

When two of these conflict, the higher one wins.

1. What it teaches is correct.
2. A learner's saved progress survives the change.
3. It loads and works from static hosting, on a phone and on a desktop.
4. It stays simple to understand, for the learner first and the code second.
5. New features and polish.

## What counts as verified

- CI's `gate` job is green on the exact commit being shipped.
- `node scripts/verify.mjs` proves the app loads and its data and scheduling rules hold.
  It uses a fake DOM, so it says nothing about layout or whether a sentence is true.
- `scripts/browser-smoke.mjs` clicks through the main flows in real Chromium. Behavior or
  UI changes outside those flows: also serve locally and use the changed path at phone
  and desktop widths, with a clean console.
- Content changes: checked against a primary source, such as vendor docs or the
  company's own incident report.

If a level wasn't done, say so instead of calling the change verified.
