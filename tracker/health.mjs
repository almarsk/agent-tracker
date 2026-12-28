// where the tokens went: node health.mjs [HOURS], from the logs Claude Code keeps here; only numbers leave this file
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LOGS as logs, weight } from "./usage.mjs";
const since = Date.now() - Number(process.argv[2] || 12) * 3600e3;
let files = [];
try { files = readdirSync(logs, { withFileTypes: true }).flatMap((e) => {
  const f = join(logs, e.name), sub = join(f, "subagents");
  if (e.isFile()) return f.endsWith(".jsonl") ? [[f, false]] : [];
  return existsSync(sub) ? readdirSync(sub).filter((n) => n.endsWith(".jsonl")).map((n) => [join(sub, n), true]) : [];
}).filter(([f]) => statSync(f).mtimeMs > since); } catch {}

const seen = new Set();
let all = 0, lead = 0, calls = 0, big = 0, written = 0, rewritten = 0;
for (const [f, sub] of files) {
  let last = 0;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    if (!line.includes('"usage"')) continue;
    let d;
    try { d = JSON.parse(line); } catch { continue; }
    const u = d.message?.usage;
    if (d.type !== "assistant" || !u) continue;
    const at = Date.parse(d.timestamp), gap = last ? at - last : 0;
    last = at;
    // one answer is written in several lines, and a branched session repeats old ones
    if (at < since || seen.has(d.message.id)) continue;
    seen.add(d.message.id);
    const n = weight(u);
    all += n;
    if (!sub) { lead += n; continue; }
    calls++;
    written += u.cache_creation_input_tokens || 0;
    if (gap > 5 * 60e3) rewritten += u.cache_creation_input_tokens || 0;
    if ((u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) > 150e3) big++;
  }
}
const pct = (a, b) => `${b ? Math.round((100 * a) / b) : 0} %`;
console.log(`tokens ${(all / 1e6).toFixed(1)} M weighted`);
console.log(`lead session ${pct(lead, all)}`);
console.log(`agent calls over 150k context ${pct(big, calls)}`);
console.log(`agent cache writes after 5 idle minutes ${pct(rewritten, written)}`);
