// an agent says what it does now: node tell.mjs NAME "running the tests" [ID=60] | node tell.mjs NAME done "what came out" | node tell.mjs NAME failed "why"
// each line lands on the tracker page; one file per agent, so agents never write over each other
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const [name, ...rest] = process.argv.slice(2);
if (!/^[a-z0-9-]{1,40}$/.test(name ?? "") || !rest.length) { console.error('usage: tell.mjs NAME [done|failed] "text"'); process.exit(1); }
const state = ["done", "failed"].includes(rest[0]) ? rest.shift() : "running";
mkdirSync(new URL("agents/", import.meta.url), { recursive: true });
// ID=PERCENT or ID=test|built|review|back|ok after the text: where the agent puts an item, the page takes it from here
const items = {};
while (/^[a-z][a-z0-9-]*=(\d{1,3}|test|built|review|back|ok)$/.test(rest.at(-1) ?? "")) { const [id, n] = rest.pop().split("="); items[id] = /^\d/.test(n) ? Math.min(Number(n), 99) : n; }
appendFileSync(new URL(`agents/${name}.jsonl`, import.meta.url), JSON.stringify({ at: Date.now(), state, text: rest.join(" "), ...(Object.keys(items).length && { items }) }) + "\n");
// a passed review is the tick
for (const [id, n] of Object.entries(items)) if (n === "ok") spawnSync(process.execPath, [fileURLToPath(new URL("set.mjs", import.meta.url)), "item", id, "100"], { stdio: "inherit" });
