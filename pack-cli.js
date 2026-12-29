import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { nodeBundle } from "./node-bundle.js";

mkdirSync("dist", { recursive: true });
for (const file of ["cli", "engine"]) {
  const out = "dist/omni-" + file + ".mjs";
  writeFileSync(
    out,
    await nodeBundle(file === "engine" ? "library.js" : file + ".js"),
  );
  if (file === "cli") chmodSync(out, 0o755);
}
