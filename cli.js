#!/usr/bin/env node
import { replayProject } from "./project.js";
import { inferColumn } from "./completion.js";
import { extname } from "node:path";
import { applyDecisions } from "./changes.js";
import { read, output } from "./engine.js";
import { workbook } from "./xlsx.js";
import { isMainThread } from "node:worker_threads";
import { readInput, argumentsFor, encodingHelp } from "./cli-input.js";
import { readFileSync, writeFileSync } from "node:fs";
import { transform, formats } from "./runtime.js";
import { decodeRecipe, encodeRecipe } from "./recipe.js";
import { service } from "./service.js";
const usage =
  "omni <recipe.json|-> [format] [input-file] [output-file]\nomni replay <name.omni.json> [format] [output-file]\nomni serve <recipe.json|-> [port]\nomni teach <column> <table.csv> [recipe.json]\nomni check <changes.json> <source.csv>\nomni apply <changes.json> <source.csv> <output.xlsx|csv|tsv|json|jsonl>\nFormats: " +
  Object.keys(formats).join(", ") +
  ". Use - to preserve all fields." +
  encodingHelp;
const recipe = (path) => {
  if (path === "-") return null;
  if (!path) throw Error(usage);
  const parsed = JSON.parse(readInput(path));
  const { columns, input, lookup } = decodeRecipe(parsed);
  return encodeRecipe(columns, input, lookup);
};
if (isMainThread)
  try {
    const {
      args: [action, arg, input, out],
      encoding,
      reference,
    } = argumentsFor(process.argv.slice(2));
    if (action === "replay") {
      if (!arg || encoding || reference || process.argv.length > 6)
        throw Error(usage);
      const { format, result } = replayProject(
        new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(arg)),
      );
      const to = input || format;
      if (!Object.hasOwn(formats, to)) throw Error("Unknown output format");
      const bytes =
        to === "xlsx" ? workbook(result) : Buffer.from(output(result, to));
      if (out) writeFileSync(out, bytes, { flag: "wx" });
      else process.stdout.write(bytes);
    } else if (action === "teach") {
      if (
        !arg ||
        !input ||
        process.argv.slice(2).length > (encoding ? 2 : 0) + 4
      )
        throw Error(usage);
      const { summary, recipe } = inferColumn(
        read(readInput(input, encoding)),
        arg,
      );
      if (out && recipe)
        writeFileSync(out, JSON.stringify(recipe, null, 2) + "\n", {
          flag: "wx",
        });
      console.log(JSON.stringify(summary, null, 2));
      if (!recipe) process.exitCode = 2;
    } else if (action === "check" || action === "apply") {
      if (
        !arg ||
        !input ||
        (action === "apply" ? !out : !!out) ||
        process.argv.slice(2).length >
          (encoding ? 2 : 0) + (action === "apply" ? 4 : 3)
      )
        throw Error(usage);
      const patch = readInput(arg, "utf-8");
      const { summary, table } = applyDecisions(
        read(readInput(input, encoding)),
        patch,
      );
      if (action === "check") console.log(JSON.stringify(summary));
      else {
        const format = extname(out).slice(1).toLowerCase();
        if (!["xlsx", "json", "jsonl", "csv", "tsv"].includes(format))
          throw Error("Use xlsx, json, jsonl, csv or tsv for reviewed output.");
        writeFileSync(
          out,
          format === "xlsx" ? workbook(table) : output(table, format),
          { flag: "wx" },
        );
      }
    } else if (action === "serve") {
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
        reference === undefined ? undefined : readInput(reference, encoding),
      );
      if (out) writeFileSync(out, bytes, { flag: "wx" });
      else process.stdout.write(bytes);
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
