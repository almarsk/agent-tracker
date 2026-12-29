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
- `waits/`: who waits for the owner, written by `waits.mjs`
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

## waits for you
- the card and the line under the title say who waits for the owner, and why
- said by the harness's own hooks, never by the agent; no hooks set up, nothing shown
- `waits.mjs` keeps the reason, the harness, the time and the agent's name, no prompt or command text
- it never approves or denies, and always exits 0
- the name: the first `tell.mjs NAME` a session or subagent runs; before that "an unnamed agent"
- copy the settings into the project, or merge them into what is there

| harness | from `.tracker/hooks/` | to | it sees | it does not see |
|---|---|---|---|---|
| Claude Code | `claude-code.json` | `.claude/settings.json` | permission, question, plan approval, add-on input, turn ended, interrupted, API error | the moment a permission is given: the wait clears when the tool ends |
| Codex CLI | `codex.json` | `.codex/hooks.json`, then trust it in `/hooks` | permission, turn ended, interrupted | questions; which subagent asks for a permission |
| Cursor | `cursor.json` | `.cursor/hooks.json` | turn ended | permission prompts and questions: Cursor has no hook for them |
| Gemini CLI | `gemini.json` | `.gemini/settings.json` | permission, question, turn ended | |
| GitHub Copilot CLI | `copilot.json` | `.github/hooks/tracker.json` | permission, question, add-on input, turn ended | |
| OpenCode | `opencode.js` | `.opencode/plugins/tracker-waits.js` | permission, question, turn ended, error | OpenCode 2 plugin format |
| Aider | none | see below | turn ended | permission prompts; which agent it is, unless named |

- Aider: `aider --notifications --notifications-command "node .tracker/waits.mjs turn aider NAME"`
  - cleared by the agent's next `tell.mjs` line
- a refused permission stays on the card until the agent's next tool ends or its turn does
- Cursor's command line fires fewer hooks than the editor in some builds
- Copilot also reads `.claude/settings.json`: with both set up, the harness named may be the wrong one
- written from each harness's docs, tried with sample payloads, not yet inside the harnesses

## the board
- planned, building, testing, review, done
- newest word wins, an agent's or the main agent's
- a reviewer's `ok` ticks the item
- sent back: the card is in building again, with the reason and its round
- the main agent ticks only what no reviewer reads
- `node .tracker/health.mjs` prints where the tokens went
