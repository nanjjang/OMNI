#!/usr/bin/env node
import { isMainThread } from "node:worker_threads";
import { readInput, argumentsFor, encodingHelp } from "./cli-input.js";
import { writeFileSync } from "node:fs";
import { transform, formats } from "./runtime.js";
import { decodeRecipe, encodeRecipe } from "./recipe.js";
import { service } from "./service.js";
const usage =
  "omni <recipe.json|-> [format] [input-file] [output-file]\nomni serve <recipe.json|-> [port]\nFormats: " +
  Object.keys(formats).join(", ") +
  ". Use - to preserve all fields." +
  encodingHelp;
const recipe = (path) => {
  if (path === "-") return null;
  if (!path) throw Error(usage);
  const parsed = JSON.parse(readInput(path));
  const { columns, input } = decodeRecipe(parsed);
  return encodeRecipe(columns, input);
};
if (isMainThread)
  try {
    const {
      args: [action, arg, input, out],
      encoding,
    } = argumentsFor(process.argv.slice(2));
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
        readInput(input, encoding),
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
