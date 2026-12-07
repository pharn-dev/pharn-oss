#!/usr/bin/env node
// Runs `node run.mjs <cond> <trial>` for each COND:TRIAL argument, one after another.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const KIT = path.dirname(fileURLToPath(import.meta.url));
for (const spec of process.argv.slice(2)) {
  const [c, t] = spec.split(":");
  const r = spawnSync(process.execPath, [path.join(KIT, "run.mjs"), c, t], { stdio: "inherit" });
  if (r.status === 3) process.exit(3);
}
