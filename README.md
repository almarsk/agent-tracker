# domneni tracker
- a live page of the work, many agents at once
- it watches, it starts nothing and assigns nothing
- give an agent this repo's link: https://github.com/almarsk/domneni-tracker

## put it in a project
- clone, copy `tracker/` into the project as `.tracker/`
- copy `skills/domneni-tracker` into the project's skills folder
  - Cursor: `.cursor/skills/domneni-tracker`
  - Claude Code: `.claude/skills/domneni-tracker`
- `node .tracker/serve.mjs`, then http://localhost:4747
- another port: `TRACKER_PORT=4750 node .tracker/serve.mjs`
- Node 18 or newer, no packages to install

## the files
- `pipeline.json`: the items, written by `set.mjs`
- `agents/NAME.jsonl`: each agent's steps, written by `tell.mjs`
- `agents/NAME.launch`: its harness and told token counts
- all stay on this computer, not in git
- token counts come from the logs Claude Code keeps for this project
  - no logs: the board still works, the counts stay empty
- `USAGE_LOGS`: another log folder, when the default is wrong

## start a round
- `node .tracker/set.mjs new "the work"`
- `node .tracker/set.mjs add ID AREA NAME TEXT POINTS`
  - points: 1 small, 2 middle, 4 large
- `node .tracker/set.mjs who ID AGENT...` when an item is handed out
- the page has no add button, items change only through these commands

## how an agent reports
- `node .tracker/tell.mjs NAME "what and why"`
- end the line with how far an item is: `ID=60`, `ID=test`, `ID=built`
- last line: `tell.mjs NAME done "what came out"`, or `failed "why"`
- the skill is the loop: building, testing, review, done

## other harnesses
- whoever starts an agent names it: `node .tracker/tell.mjs NAME harness cursor`
- without Claude Code logs: `node .tracker/tell.mjs NAME tokens IN OUT [CACHED]`
- a name used again after `done` or `failed` starts its clock again

## the board
- planned, building, testing, review, done
- newest word wins, an agent's or the main agent's
- a reviewer's `ok` ticks the item
- sent back: the card is in building again, with the reason and its round
- the main agent ticks only what no reviewer reads
- `node .tracker/health.mjs` prints where the tokens went
