import { linkTables } from "./lookup.js";
import { decodeRecipe, readSource } from "./recipe.js";
import { project, output } from "./engine.js";
import { workbook } from "./xlsx.js";
export const formats = {
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  json: "application/json",
  jsonl: "application/x-ndjson",
  txt: "text/plain",
  html: "text/html",
  md: "text/markdown",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export function transform(input, spec, format, reference) {
  if (!Object.hasOwn(formats, format)) throw Error("Unknown output format");
  const recipe = spec === null ? null : decodeRecipe(spec);
  if (reference !== undefined && !recipe?.lookup)
    throw Error("This recipe does not use a reference table.");
  if (recipe?.lookup && reference === undefined) {
    let pair;
    try {
      pair = JSON.parse(input);
    } catch {}
    if (typeof pair?.source !== "string" || typeof pair.reference !== "string")
      throw Error(
        "Pass --reference file.csv or a JSON object with source and reference table strings.",
      );
    input = pair.source;
    reference = pair.reference;
  }
  let source = readSource(input, recipe?.input);
  if (recipe?.lookup)
    source = linkTables(source, readSource(reference, null), recipe.lookup);
  const table = recipe ? project(source, recipe.columns) : source;
  return {
    bytes:
      format === "xlsx" ? workbook(table) : Buffer.from(output(table, format)),
    rows: table.rows.length,
  };
}
