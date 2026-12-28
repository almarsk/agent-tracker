// the token count, off the server's thread: the logs are big and a busy disk would stall the page
import { parentPort } from "node:worker_threads";
import { usage } from "./usage.mjs";
parentPort.on("message", ({ agents, from }) => parentPort.postMessage({ from, used: usage(agents, from) }));
