---
name: agent-tracker
description: Move work through building, testing, review and done on a live agent tracker. Use when a project has .tracker/, when asked to use the tracker, or when many agents work at once and the owner watches a page.
---

# agent tracker
- a monitoring page, http://localhost:4747
- it starts nothing and assigns nothing
- you report, the page derives the board
- the commands live in the project's `.tracker/`

## start
- if the page is down: `node .tracker/serve.mjs`
- if there is no pipeline yet: `node .tracker/set.mjs new "TITLE"`
- your name: short, lowercase, letters digits hyphens

## say what you do
- at the start, at every new step, and at the end:
  - `node .tracker/tell.mjs NAME "one plain sentence, what and why"`
- write for someone who does not know the code
- a step every few minutes at least
- end the line with how far each item is

## the words
- builder
  - `ID=60` while building
  - `ID=test` once written, being tested
  - `ID=built` once committed, not before
- reviewer, never the one who built it
  - `ID=review` when you start reading
  - it passes: `ID=ok`
  - it does not: `ID=back`, the line's text is the reason on the card
- builder fixing a send-back
  - `ID=80`, then `ID=built` again

## done
- 100 only after a reviewer, or the main agent when no reviewer reads it
- a reviewer's `ok` is the tick
- last line: `tell.mjs NAME done "what came out"`
- if you stop: `tell.mjs NAME failed "why"`

## the main agent
- `set.mjs add ID AREA NAME TEXT POINTS` for each item
- `set.mjs who ID AGENT...` when handing out
- `set.mjs item ID 100` only for work no reviewer reads
- keep the page current at every hand-out and report
- an agent that died: `tell.mjs NAME failed "why"` for it

## never
- do not tick your own item
- do not start or assign work through the tracker
- do not put pipeline data or agent logs in git
