import Papa from "papaparse";
const fail = (m) => {
  throw Error(m);
};
export function read(raw) {
  const s = raw.replace(/^\uFEFF/, "").trimEnd();
  if (!s.trim()) fail("Paste CSV, TSV or a JSON array to begin.");
  let keys, rows;
  if (/^\s*[\[{]/.test(s)) {
    const data = JSON.parse(s);
    const records = Array.isArray(data) ? data : [data];
    if (!records.every((x) => x && typeof x === "object" && !Array.isArray(x)))
      fail("Expected JSON objects.");
    keys = [...new Set(records.flatMap(Object.keys))];
    rows = records.map((r) =>
      keys.map((k) =>
        !Object.hasOwn(r, k) || r[k] == null
          ? ""
          : typeof r[k] === "object"
            ? JSON.stringify(r[k])
            : String(r[k]),
      ),
    );
  } else {
    const p = Papa.parse(s, {
      skipEmptyLines: true,
      delimitersToGuess: [",", "\t", ";", "|"],
    });
    const error = p.errors.find((x) => x.code !== "UndetectableDelimiter");
    if (error) fail(error.message);
    [keys, ...rows] = p.data;
  }
  if (!rows.length || !keys.length)
    fail("Include a header and at least one record.");
  if (
    keys.some((x) => !x.trim() || /[{}\r\n|]/.test(x)) ||
    new Set(keys).size !== keys.length
  )
    fail("Use unique nonempty headers without braces, pipes or line breaks.");
  let i = rows.findIndex((r) => r.length !== keys.length);
  if (i >= 0)
    fail(
      "Record " +
        (i + 1) +
        " has " +
        rows[i].length +
        " fields. Expected " +
        keys.length +
        ".",
    );
  return { keys, rows };
}
export const ops = {
  raw: (s) => s,
  upper: (s) => s.toUpperCase(),
  lower: (s) => s.toLowerCase(),
  trim: (s) => s.trim(),
  slug: (s) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, ""),
  url: (s) => encodeURIComponent(s),
  first: (s) => s.trim().split(/\s+/)[0],
  last: (s) => s.trim().split(/\s+/).at(-1),
};
export function learn({ keys, rows }, example, index = 0) {
  const choices = new Map();
  rows[index].forEach((s, i) => {
    for (const [op, f] of Object.entries(ops)) {
      const value = f(s);
      if (!value || value.length < 2 || !example.includes(value)) continue;
      const ref = "{{" + keys[i] + (op === "raw" ? "" : "|" + op) + "}}";
      if (!choices.has(value)) choices.set(value, new Map());
      const options = choices.get(value);
      if (!options.has(i)) options.set(i, ref);
    }
  });
  let template = "",
    warnings = new Set();
  const values = [...choices.keys()].sort((a, b) => b.length - a.length);
  for (let i = 0; i < example.length;) {
    const v = values.find((v) => example.startsWith(v, i));
    if (!v) {
      template += example[i++];
      continue;
    }
    const refs = [...choices.get(v).values()];
    if (refs.length > 1) {
      warnings.add("Ambiguous “" + v + "” → " + refs.join(" or "));
      template += v;
    } else template += refs[0];
    i += v.length;
  }
  return { template, warnings: [...warnings] };
}
export function render({ keys, rows }, template) {
  const pattern = /\{\{([^{}]+)\}\}/g;
  if (/[{}]{2}/.test(template.replace(pattern, "")))
    fail("Incomplete field reference.");
  const funcs = new Map();
  for (const [token, expr] of template.matchAll(pattern)) {
    const [key, op = "raw", extra] = expr.split("|");
    const i = keys.indexOf(key);
    if (i < 0 || !Object.hasOwn(ops, op) || extra !== undefined)
      fail("Unknown field or operation in " + token);
    funcs.set(token, (r) => ops[op](r[i]));
  }
  return rows.map((r) => template.replace(pattern, (t) => funcs.get(t)(r)));
}
export function project(table, spec) {
  if (
    !Array.isArray(spec) ||
    !spec.length ||
    spec.some(
      (c) =>
        typeof c?.name !== "string" ||
        !c.name.trim() ||
        typeof c.template !== "string",
    ) ||
    new Set(spec.map((c) => c.name)).size !== spec.length
  )
    fail("Use one or more unique named columns.");
  const cols = spec.map((c) => render(table, c.template));
  return {
    keys: spec.map((c) => c.name),
    rows: table.rows.map((_, i) => cols.map((c) => c[i])),
  };
}
export function output({ keys, rows }, fmt) {
  if (fmt === "json")
    return JSON.stringify(
      rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]]))),
      null,
      2,
    );
  if (fmt === "md")
    return [keys, keys.map(() => "---"), ...rows]
      .map(
        (r) =>
          "| " +
          r
            .map((x) =>
              x
                .replaceAll("\\", "\\\\")
                .replaceAll("|", "\\|")
                .replace(/\r\n?|\n/g, "<br>"),
            )
            .join(" | ") +
          " |",
      )
      .join("\n");
  if (fmt === "txt") return rows.map((r) => r.join("\t")).join("\n");
  if (!["tsv", "csv"].includes(fmt)) fail("Unknown format.");
  return Papa.unparse([keys, ...rows], {
    delimiter: fmt === "csv" ? "," : "\t",
    escapeFormulae: /^[\s]*[=+\-@]|^[\t\r\n]/,
  });
}
