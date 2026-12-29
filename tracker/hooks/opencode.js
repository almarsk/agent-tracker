// OpenCode plugin: its events to the tracker's waits.mjs; copy to .opencode/plugins/tracker-waits.js
import { spawn } from "node:child_process";
import { join } from "node:path";

const KINDS = {
  "permission.asked": "permission", "permission.v2.asked": "permission", "permission.updated": "permission",
  "question.asked": "question", "question.v2.asked": "question",
  "permission.replied": "resume", "permission.v2.replied": "resume",
  "question.replied": "resume", "question.v2.replied": "resume", "question.rejected": "resume", "question.v2.rejected": "resume",
  "session.error": "error",
};

export const TrackerWaits = async ({ directory }) => {
  const children = new Set();
  // only the session's id and, for its own name, a shell command go to the script; it keeps neither text
  const say = (kind, sessionID, command) => {
    if (!sessionID) return;
    try {
      const c = spawn("node", [join(directory, ".tracker/waits.mjs"), kind, "opencode"], { stdio: ["pipe", "ignore", "ignore"] });
      c.on("error", () => {});
      c.stdin.on("error", () => {});
      c.stdin.end(JSON.stringify({ sessionID, args: { command } }));
      c.unref();
    } catch {}
  };
  return {
    event: async ({ event }) => {
      const p = event.properties || {};
      // a subagent is a child session: its end is not a wait for anyone
      if (event.type === "session.created" && p.info?.parentID) children.add(p.info.id);
      else if (event.type === "session.idle") say(children.has(p.sessionID) ? "gone" : "turn", p.sessionID);
      else if (event.type === "session.deleted") say("gone", p.info?.id || p.sessionID);
      else if (KINDS[event.type]) say(KINDS[event.type], p.sessionID);
    },
    "chat.message": async ({ sessionID }) => say("resume", sessionID),
    "tool.execute.after": async ({ sessionID, args }) => say("resume", sessionID, args?.command),
  };
};
