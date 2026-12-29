// the pipeline page: `node serve.mjs`, then http://localhost:4747; only this computer reaches it, and it only reads
// pipeline.json: the items, written by the main agent (set.mjs). agents/NAME.jsonl: every step an agent took, written by it (tell.mjs)
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { limits } from "./usage.mjs";
import { Worker } from "node:worker_threads";

const PORT = Number(process.env.TRACKER_PORT || 4747);
const at = (f) => new URL(f, import.meta.url);

const lines = (f) => (existsSync(at(f)) ? readFileSync(at(f), "utf8").split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
function agents() {
  if (!existsSync(at("agents/"))) return [];
  return readdirSync(at("agents/")).filter((f) => f.endsWith(".jsonl")).map((f) => {
    const name = f.slice(0, -6), steps = lines("agents/" + f);
    const last = steps.at(-1);
    if (!last) return;
    // a name used again after done or failed is a new run: its clock and its counts start over
    const ended = steps.slice(0, -1).findLastIndex((s) => s.state !== "running");
    const after = ended < 0 ? 0 : steps[ended].at;
    const launch = lines(`agents/${name}.launch`).filter((l) => l.at > after);
    return { name, state: last.state, since: steps[ended + 1].at, after, last: last.at, harness: launch.findLast((l) => l.harness)?.harness, told: launch.findLast((l) => l.used)?.used, steps };
  }).filter(Boolean).sort((a, b) => (a.state !== "running") - (b.state !== "running") || b.last - a.last);
}
// who waits for the owner, from waits.mjs; a step told after it means the agent went on
function waits(list) {
  if (!existsSync(at("waits/"))) return [];
  const by = new Map();
  for (const f of readdirSync(at("waits/")).filter((f) => f.endsWith(".json"))) {
    let w, name = null;
    try { w = JSON.parse(readFileSync(at("waits/" + f), "utf8")); } catch { continue; }
    try { name = readFileSync(at(`waits/${f.slice(0, -5)}.name`), "utf8"); } catch {}
    const a = name && list.find((a) => a.name === name);
    // a session nobody ended properly is forgotten after half a day
    if (Date.now() - w.at > 12 * 3600e3 || (a && a.last > w.at)) continue;
    // a finished agent's last turn is not a wait
    if (a && a.state !== "running" && (w.why === "turn" || w.why === "stopped")) continue;
    const key = name || f;
    if (!(by.get(key)?.at > w.at)) by.set(key, { name, harness: w.harness, why: w.why, at: w.at });
  }
  return [...by.values()].sort((x, y) => x.at - y.at);
}
// the logs are big, one look every ten seconds is enough
let used = { by: {}, all: 0 }, looked = 0, counted = 0, busy = false;
const counter = new Worker(new URL("usage-worker.mjs", import.meta.url));
counter.on("message", (m) => { used = m.used; busy = false; });
counter.on("error", (e) => console.error("token count:", e.message));
// where an item is: its newest word wins, an agent's or the main agent's
// ID=60 being built, ID=test written and in tests or the build queue, ID=built waits for review, ID=review being read, ID=back sent back, ID=ok passed
const stageOf = (n) => (n >= 100 ? "done" : n >= 99 ? "review" : n ? "building" : "planned");
const WORDS = { test: [90, "testing"], built: [99, "review"], review: [99, "reviewing"], back: [70, "building"], ok: [100, "done"] };
function reported(items, list) {
  const said = {}; // item -> every word an agent said of it
  for (const a of list) for (const s of a.steps) for (const [id, n] of Object.entries(s.items || {})) (said[id] ||= []).push({ at: s.at, who: a.name, n, text: s.text });
  // handed to a running agent that names no item at all: it is being built. One that names items says itself which
  const running = new Set(list.filter((a) => a.state === "running" && !a.steps.some((s) => s.items)).map((a) => a.name));
  return items.map((i) => {
    const words = (said[i.id] || []).sort((x, y) => x.at - y.at);
    const backs = words.filter((w) => w.n === "back");
    const last = words.at(-1);
    const [percent, stage] = i.percent === 100 || !last || last.at <= (i.at || 0) ? [i.percent, stageOf(i.percent)] : WORDS[last.n] || [last.n, stageOf(last.n)];
    return { ...i, percent, stage: stage === "planned" && i.who?.some((w) => running.has(w)) ? "building" : stage, who: [...new Set([...(i.who || []), ...words.map((w) => w.who)])], round: backs.length + 1, back: backs.at(-1)?.text };
  });
}
// whose waits can be seen at all: a hook has named it. An agent at work that none named may wait unseen
function named() {
  if (!existsSync(at("waits/"))) return new Set();
  return new Set(readdirSync(at("waits/")).filter((f) => f.endsWith(".name")).map((f) => { try { return readFileSync(at("waits/" + f), "utf8"); } catch { return ""; } }));
}
function state(from) {
  const list = agents();
  if (!busy && (Date.now() - looked > 10e3 || from !== counted)) {
    busy = true; looked = Date.now(); counted = from;
    counter.postMessage({ agents: list.map(({ name, since, after }) => ({ name, since, after })), from });
  }
  const exists = existsSync(at("pipeline.json"));
  const p = exists ? JSON.parse(readFileSync(at("pipeline.json"), "utf8")) : { title: "agent tracker", items: [] };
  // a log on this computer wins, else what was told for this agent
  const heard = named();
  // the hook that names it runs just after its first line, so a fresh agent gets a moment
  const each = list.map(({ told, ...a }) => ({ ...a, silent: a.state === "running" && !heard.has(a.name) && Date.now() - a.since > 10e3, used: used.io?.[a.name] || (a.last >= from ? told : undefined) }));
  const total = { in: 0, out: 0, cached: 0, ...used.total };
  for (const a of each) if (a.used?.told) for (const k of ["in", "out", "cached"]) total[k] += a.used[k];
  return { ...p, items: reported(p.items, list), updated: exists ? statSync(at("pipeline.json")).mtimeMs : 0, used: total, limits: limits(), agents: each, waits: waits(list), page: statSync(at("index.html")).mtimeMs };
}

createServer((req, res) => {
  const send = (code, type, data) => { res.writeHead(code, { "content-type": type, "cache-control": "no-store" }); res.end(data); };
  // another site open in the browser must not reach this
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return send(403, "text/plain", "");
  try {
    if (req.method === "GET" && req.url === "/") return send(200, "text/html; charset=utf-8", readFileSync(at("index.html")));
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET" && url.pathname === "/state") return send(200, "application/json", JSON.stringify(state(Number(url.searchParams.get("from")) || 0)));
    send(404, "text/plain", "");
  } catch (e) { send(500, "text/plain", e.message); }
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}`));
