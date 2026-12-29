// tokens each agent used, from the logs Claude Code keeps on this computer; only numbers leave this file
// counted the way they are paid: a token read from the cache is a tenth of one, a written one 5 tokens
// a log belongs to the name it says to tell.mjs; read on from where the last look ended
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { fileURLToPath } from "node:url";

// Claude Code names a project's log folder after the project's path
const project = fileURLToPath(new URL("../", import.meta.url)).replace(/[\\/]$/, "");
export const LOGS = process.env.USAGE_LOGS || join(homedir(), ".claude/projects", project.replace(/[^a-zA-Z0-9]/g, "-"));
const DAY = 24 * 3600e3;
const logs = new Map();

export const weight = (u) => {
  const w = u.cache_creation_input_tokens || 0, long = u.cache_creation?.ephemeral_1h_input_tokens || 0;
  return (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) * 0.1 + (w - long) * 1.25 + long * 2 + (u.output_tokens || 0) * 5;
};

function files() {
  const recent = (f) => f.endsWith(".jsonl") && Date.now() - statSync(f).mtimeMs < DAY;
  return readdirSync(LOGS, { withFileTypes: true }).flatMap((e) => {
    const f = join(LOGS, e.name), sub = join(f, "subagents");
    if (e.isFile()) return [f];
    return existsSync(sub) ? readdirSync(sub).map((n) => join(sub, n)) : [];
  }).filter(recent);
}

function readOn(f) {
  const log = logs.get(f) || { at: 0, rest: Buffer.alloc(0), name: "", used: new Map() };
  logs.set(f, log);
  const fd = openSync(f, "r");
  try {
    const more = Buffer.alloc(Math.max(0, fstatSync(fd).size - log.at));
    const n = readSync(fd, more, 0, more.length, log.at);
    log.at += n;
    const all = Buffer.concat([log.rest, more.subarray(0, n)]), end = all.lastIndexOf(10) + 1;
    log.rest = all.subarray(end);
    for (const line of all.subarray(0, end).toString("utf8").split("\n")) {
      if (!line.includes('"usage"')) continue;
      let d;
      try { d = JSON.parse(line); } catch { continue; }
      if (d.type !== "assistant" || !d.message?.usage) continue;
      // one answer is written in several lines with the same id, the last one is whole
      const u = d.message.usage;
      log.used.set(d.message.id, { at: Date.parse(d.timestamp), n: weight(u), in: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), out: u.output_tokens || 0, cached: u.cache_read_input_tokens || 0 });
      for (const b of Array.isArray(d.message.content) ? d.message.content : []) {
        // an agent's own line: not the launcher's harness or tokens, nor the failed it writes for a dead one
        const m = !log.name && b.type === "tool_use" && /tell\.mjs ([a-z0-9-]+)(?![a-z0-9-])(?!\s+(?:harness|tokens|failed)\b)/.exec(b.input?.command || "");
        if (m) log.name = m[1];
      }
    }
  } finally { closeSync(fd); }
}

// the 5-hour and the weekly limit, read from ~/.claude/limits.json when a status line writes it; a window that ended says nothing
export function limits() {
  try {
    const l = JSON.parse(readFileSync(join(homedir(), ".claude/limits.json"), "utf8"));
    const live = (w) => (w && w.resets_at * 1000 > Date.now() ? { percent: Math.round(w.used_percentage), until: w.resets_at * 1000 } : null);
    return { five: live(l.five_hour), week: live(l.seven_day) };
  } catch { return { five: null, week: null }; }
}

// { name: tokens } since each agent's own start, and all of them together
// by and all are weighted as paid; io and total are the plain counts in and out
// from: count only answers after this moment, for the page's reset
export function usage(agents, from = 0) {
  try { for (const f of files()) readOn(f); } catch { return { by: {}, all: 0, io: {}, total: { in: 0, out: 0, cached: 0 } }; }
  const seen = new Set(), by = {}, io = {}, total = { in: 0, out: 0, cached: 0 };
  let all = 0;
  for (const log of logs.values()) {
    const run = agents.find((a) => a.name === log.name);
    if (!run) continue;
    // a little before its first step, never into the run that had the name before
    const since = Math.max(run.since - 600e3, run.after || 0);
    for (const [id, u] of log.used) {
      // a session that was branched carries the old answers in both logs
      if (seen.has(id) || u.at < since || u.at < from) continue;
      seen.add(id);
      by[log.name] = (by[log.name] || 0) + u.n;
      all += u.n;
      io[log.name] ||= { in: 0, out: 0, cached: 0 };
      for (const k of ["in", "out", "cached"]) { io[log.name][k] += u[k]; total[k] += u[k]; }
    }
  }
  return { by, all, io, total };
}
