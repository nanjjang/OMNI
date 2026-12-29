import { read, project, output } from "./engine.js";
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
export function transform(input, spec, format) {
  if (!Object.hasOwn(formats, format)) throw Error("Unknown output format");
  const source = read(input);
  const table = spec === null ? source : project(source, spec);
  return {
    bytes:
      format === "xlsx" ? workbook(table) : Buffer.from(output(table, format)),
    rows: table.rows.length,
  };
}
