---
name: domneni-tracker
description: Move work through building, testing, review and done on the agent tracker, cut work into items for it, and explain its page. Use when setting the tracker up in a project, when a project has .tracker/, when asked to use the tracker, when asked what something on the page means, or when many agents work at once and the owner watches a page.
---

# agent tracker
- a monitoring page, http://localhost:4747
- it starts nothing and assigns nothing
- you report, the page derives the board
- the commands live in the project's `.tracker/`

## set up, in this order
1. `.tracker/` in the project, a copy of the repo's `tracker/`
2. this skill in the project's skills folder
3. **the hooks of every harness that will work here**
  - without them the page never shows who waits for the owner
  - silence then looks the same as nobody waiting
  - the settings are the owner's: show them, merge after an ok, keep what is there

| harness | from `.tracker/hooks/` | to |
|---|---|---|
| Claude Code | `claude-code.json` | `.claude/settings.json`, or `settings.local.json` for yourself only |
| Codex CLI | `codex.json` | `.codex/hooks.json`, then trust it in `/hooks` |
| Cursor | `cursor.json` | `.cursor/hooks.json`, reports a finished turn only |
| Gemini CLI | `gemini.json` | `.gemini/settings.json` |
| GitHub Copilot CLI | `copilot.json` | `.github/hooks/tracker.json` |
| OpenCode | `opencode.js` | `.opencode/plugins/tracker-waits.js` |

4. check it: restart the harness or open its `/hooks`, then let an agent ask you a question
  - its card must say it waits, until you answer
  - nothing shows: the hooks are not loaded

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
- a name used again after that is a new run, its clock starts again

## analyse, then cut
- unasked, before the first item: the owner should not have to push for it
- read what the plan touches: code, notes, what is half done already
- take every line of the plan apart
  - each result the owner can check
  - what it needs first, what it breaks, what shares its files
  - the unsaid parts: tests, texts, docs, settings, every screen and caller
  - what only the owner can do, in order
- an item you cannot say the proof of is not analysed yet
- an open question gets a default, said with the plan
- compare the items with the plan: every line is in or later
- found more while working: add the item the same turn

## cut work into items
- one item = one result the owner can check
- name: what changes for the user, short, no file names
- text: two or three sentences for a reader without context
- area: the part of the project it belongs to
- id: short, starts with a letter, lowercase letters digits hyphens
- points: 1 small, 2 middle, 4 large
  - larger than large: split it
- one builder holds an item to its end
  - an agent gets one to three
- items that touch the same files: same agent, or one after the other
- no items for the process itself
  - review and testing are columns, not items
- what waits for the owner is an item too
  - `set.mjs item ID 0 "waits for you: the question"`
- add them all before anyone starts, the owner reads the plan in planned

## the main agent
- `set.mjs add ID AREA NAME TEXT POINTS` for each item
- `set.mjs who ID AGENT...` when handing out
- `set.mjs item ID 100` only for work no reviewer reads
- keep the page current at every hand-out and report
- an agent that died: `tell.mjs NAME failed "why"` for it

## as the launcher of an agent
- before it starts: `tell.mjs NAME harness claude-code`
  - or `cursor`, `codex`, whatever it runs in
  - the card shows it beside the name
  - the agent does not say it itself
- tokens are counted by themselves only from Claude Code's logs
- another harness: tell its totals so far, when you have them
  - `tell.mjs NAME tokens IN OUT [CACHED]`
  - whole numbers, IN includes the cached ones
  - none told: the card shows no counts

## waits for you
- the harness's hooks say it, never you: nothing to write
- not set up in this project: "set up" above
- on the page: an amber card and an amber line under the title, with why
  - tell the owner to answer in that agent's own window
- "waits not reported" on a card: no hook ever named that agent
  - it may wait unseen: set up the hooks, see "set up"

## the page, to guide the owner
- it only reads, items change through the commands
- top: percent done, weighed by points
  - tasks done, agents at work, waiting on a test
  - run time: pauses over ten minutes left out
  - time left: an estimate, shows once enough is done
  - tokens; the 5-hour and week limit when known, else a dash
- tasks by round: started, unfinished items
  - round 1 is the first try, each send-back adds one
- columns: planned, building, testing, review, done
- a card: how far, area and round, text
  - `now:` an agent on it is running
  - `waits:` nobody runs on it this moment
  - `sent back:` the reviewer's reason, until it passes
- click an item an agent holds: its agents' cards light up
- click an agent's card: its items light up
- click anywhere else: lets go
- agent cards: only those not finished or failed
  - dashed, waiting: no tokens for 90 s, on a build, a test or its turn
- reset: hides everything so far, in that browser only
  - nothing is deleted, other browsers see it all
  - an item or agent heard of again comes back

## never
- do not tick your own item
- do not start or assign work through the tracker
- do not put pipeline data or agent logs in git
