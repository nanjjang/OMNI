#!/usr/bin/env node
import { isMainThread } from "node:worker_threads";
import { readFileSync, writeFileSync } from "node:fs";
import { transform, formats } from "./runtime.js";
import { decodeRecipe, encodeRecipe } from "./recipe.js";
import { service } from "./service.js";
const usage =
  "omni <recipe.json|-> [format] [input-file] [output-file]\nomni serve <recipe.json|-> [port]\nFormats: " +
  Object.keys(formats).join(", ") +
  ". Use - to preserve all fields.";
const recipe = (path) => {
  if (path === "-") return null;
  if (!path) throw Error(usage);
  const parsed = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  const { columns, input } = decodeRecipe(parsed);
  return encodeRecipe(columns, input);
};
if (isMainThread)
  try {
    const [action, arg, input, out] = process.argv.slice(2);
    if (action === "serve") {
      const port = Number(input ?? 7341);
      if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw Error("Invalid port");
      const server = service(recipe(arg));
      server.once("error", (e) => {
        console.error(e.message);
        process.exitCode = 1;
      });
      server.listen(port, "127.0.0.1", () =>
        console.error(
          "OMNI listening on http://127.0.0.1:" +
            port +
            "/v1/convert/{format} · Ctrl+C to stop",
        ),
      );
    } else if (action === "--help") console.log(usage);
    else {
      const spec = recipe(action);
      const { bytes } = transform(
        readFileSync(input || 0, "utf8"),
        spec,
        arg || "txt",
      );
      if (out) writeFileSync(out, bytes, { flag: "wx" });
      else process.stdout.write(bytes);
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
