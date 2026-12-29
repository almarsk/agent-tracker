// an agent waits for the owner: said by its harness's own hooks, never by the agent
// node waits.mjs KIND HARNESS [NAME] < the hook's payload
// KIND: permission question plan form turn stopped error (it waits) | resume (it goes on) | gone (it ended)
// it decides nothing: no output (gemini wants {}), always exit 0
// kept in waits/: the kind, the harness, the time and the tracker name, nothing else of the payload
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";

const [kind, harness = "agent", named] = process.argv.slice(2);
const WAITS = ["permission", "question", "plan", "form", "turn", "stopped", "error"];
const dir = new URL("waits/", import.meta.url);

const input = () => new Promise((done) => {
  if (process.stdin.isTTY) return done("");
  let text = "";
  const end = () => done(text);
  setTimeout(end, 1000).unref();
  process.stdin.on("data", (d) => (text += d)).on("end", end).on("error", end);
});
const read = (f) => { try { return readFileSync(new URL(f, dir), "utf8"); } catch { return ""; } };
const write = (f, text) => {
  mkdirSync(dir, { recursive: true });
  const tmp = new URL(`${f}.${process.pid}`, dir);
  writeFileSync(tmp, text);
  renameSync(tmp, new URL(f, dir));
};
const drop = (f) => rmSync(new URL(f, dir), { force: true });

// the shell command of a tool call, wherever this harness puts it; read for the agent's name, never kept
function command(p) {
  let args = p.tool_input ?? p.toolArgs ?? p.args;
  if (typeof args === "string") { try { args = JSON.parse(args); } catch { return ""; } }
  return String(args?.command ?? p.command ?? "");
}

try {
  let p = {};
  try { p = JSON.parse(await input()) || {}; } catch {}
  // a subagent has its own id beside the session's
  const id = String(p.agent_id || p.agentId || p.conversation_id || p.session_id || p.sessionId || p.sessionID || named || harness);
  const key = /^[A-Za-z0-9_-]{1,80}$/.test(id) ? id : createHash("sha256").update(id).digest("hex").slice(0, 32);
  // the first `tell.mjs NAME` seen from an id is its name; the launcher's and the main agent's lines about another agent are not
  const said = named || /\bnode\s+\S*tell\.mjs["']?\s+([a-z0-9-]{1,40})(?=\s)(?!\s+(?:harness|tokens|done|failed)\b)/.exec(command(p))?.[1];
  if (said && /^[a-z0-9-]{1,40}$/.test(said) && !read(key + ".name")) write(key + ".name", said);

  let why = kind;
  if (kind === "permission" && ["AskUserQuestion", "ask_user"].includes(p.tool_name)) why = "question";
  if (kind === "permission" && p.tool_name === "ExitPlanMode") why = "plan";
  // its subagents still work: the turn ended, but nobody has to come (a left-running server does not count)
  if (why === "turn" && p.background_tasks?.some((t) => t.status === "running" && ["subagent", "teammate", "workflow"].includes(t.type))) why = "resume";
  if (why === "turn" && p.status === "aborted") why = "stopped";
  if (why === "turn" && p.status === "error") why = "error";

  if (why === "gone") { drop(key + ".json"); drop(key + ".name"); }
  else if (why === "resume") drop(key + ".json");
  else if (WAITS.includes(why)) {
    // a question also raises the harness's permission notice, the question says more
    let old; try { old = JSON.parse(read(key + ".json")); } catch {}
    if (!(why === "permission" && ["question", "plan"].includes(old?.why))) write(key + ".json", JSON.stringify({ at: Date.now(), why, harness: harness.slice(0, 30) }));
  }
} catch {}
if (harness === "gemini") process.stdout.write("{}");
process.exit(0);
