// the main agent's hand on pipeline.json
// node set.mjs new TITLE | add ID AREA NAME [TEXT] [POINTS] | item ID PERCENT [NOTE] | who ID AGENT... | points ID N
// points: how hard the item is, 1 small, 2 middle, 4 large; the page weighs done and time left by them
// who: the agents that work on it, their cards light up when the item is clicked
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
const at = new URL("pipeline.json", import.meta.url);
const [what, id, ...a] = process.argv.slice(2);
if (!["new", "add", "item", "who", "points"].includes(what) || !id) { console.error("usage: set.mjs new TITLE | add ID AREA NAME [TEXT] | item ID PERCENT [NOTE] | who ID AGENT... | points ID N"); process.exit(1); }
let p = existsSync(at) ? JSON.parse(readFileSync(at, "utf8")) : { title: "domneni tracker", items: [] };
if (what === "new") {
  // a new round: the old items and the agents' steps go
  p = { title: id, items: [] };
  for (const dir of ["agents/", "waits/"]) rmSync(new URL(dir, import.meta.url), { recursive: true, force: true });
} else if (what !== "add") {
  const i = p.items.find((i) => i.id === id);
  if (!i) throw new Error("no item " + id);
  Object.assign(i, what === "who" ? { who: a } : what === "points" ? { points: Number(a[0]) } : { percent: Number(a[0]), note: a[1] ?? "", at: Date.now() });
} else {
  if (p.items.some((i) => i.id === id)) throw new Error("there is already an item " + id);
  p.items.push({ id, area: a[0], name: a[1], percent: 0, note: "", text: a[2] ?? "", points: Number(a[3] ?? 2), at: Date.now() });
}
writeFileSync(at, `{\n  "title": ${JSON.stringify(p.title)},\n  "items": [\n${p.items.map((x) => "    " + JSON.stringify(x)).join(",\n")}\n  ]\n}\n`);
