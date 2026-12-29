---
name: empirical-research
description: How to settle a question with evidence before building or claiming anything. Read before choosing an approach or writing a technical claim.
---

# Empirical research

- **Primary sources first**: vendor docs, the RFC, the source code, the company's own
  incident report. A blog, a forum answer or memory is a lead, not proof. Note the link
  and the date you read it.
- **Say what would prove you wrong**, then build the smallest prototype that could show
  it. A test that cannot fail tells you nothing.
- **Watch it fail before you trust it passing.** Plant the bug the check is meant to
  catch and see it go red.
- **Measure the real thing**: the app, the browser, the exit code. Reading the code is a
  hypothesis about what it does.
- **Report what you did not test.** "Unknown" is a valid result; a guess written as a
  fact is not.
