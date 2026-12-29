#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { read, project, output } from "./engine.js";
try {
  const [recipe, format = "txt"] = process.argv.slice(2);
  if (!recipe)
    throw Error(
      "Usage: omni recipe.json [txt|csv|tsv|json|jsonl|html|md] < data.csv",
    );
  console.log(
    output(
      project(
        read(readFileSync(0, "utf8")),
        JSON.parse(readFileSync(recipe, "utf8")),
      ),
      format,
    ),
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
