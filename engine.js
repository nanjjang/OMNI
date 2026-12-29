import Papa from "papaparse";
const fail = (m) => {
  throw Error(m);
};
export function read(raw) {
  const s = raw.replace(/^\uFEFF/, "").replace(/[\r\n]+$/, "");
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
  digits: (s) => s.replace(/\D/g, ""),
  domain: (s) => (s.includes("@") ? s.split("@").at(-1) : ""),
  user: (s) => (s.includes("@") ? s.split("@")[0] : ""),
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

// Match several examples at once. Each state holds one cursor per output.
// Bound exploration so incompatible examples cannot freeze the editor.
export function solve({ keys, rows }, points) {
  const indices = Object.keys(points),
    targets = Object.values(points);
  const warn = (message) => ({ template: "", warnings: [message] });
  if (
    targets.some((x) => x.length > 512) ||
    indices.length > 10 ||
    keys.length > 100
  )
    return warn(
      "Use up to 10 short examples and 100 columns, or edit the rule.",
    );
  const candidates = [];
  keys.forEach((key, i) => {
    const seen = new Set();
    for (const [op, f] of Object.entries(ops)) {
      const parts = indices.map((n) => f(rows[n][i]));
      const id = JSON.stringify(parts);
      if (
        seen.has(id) ||
        parts.every((x) => x === parts[0]) ||
        parts.some((v, j) => !targets[j].includes(v))
      )
        continue;
      seen.add(id);
      candidates.push({
        parts,
        ref: "{{" + key + (op === "raw" ? "" : "|" + op) + "}}",
        weight: parts.reduce((n, x) => n + x.length, 0),
      });
    }
  });
  candidates.sort((a, b) => b.weight - a.weight);
  const memo = new Map();
  let budget = 20000;
  function visit(pos) {
    const id = pos.join(",");
    if (memo.has(id)) return memo.get(id);
    if (pos.every((p, i) => p === targets[i].length)) return [""];
    if (--budget < 0) return [];
    let options = [];
    for (const { parts, ref } of candidates) {
      if (!parts.every((x, i) => targets[i].startsWith(x, pos[i]))) continue;
      const next = pos.map((p, i) => p + parts[i].length);
      for (const tail of visit(next)) {
        options.push(ref + tail);
        if (options.length >= 2) break;
      }
      if (options.length >= 2) break;
    }
    if (!options.length) {
      const ch = targets[0][pos[0]];
      if (ch && pos.every((p, i) => targets[i][p] === ch))
        options = visit(pos.map((p) => p + 1)).map((t) => ch + t);
    }
    memo.set(id, options);
    return options;
  }
  const rules = visit(indices.map(() => 0));
  if (budget < 0 || !rules.length)
    return warn("No shared rule found. Adjust the examples or edit the rule.");
  if (rules.length > 1)
    return {
      template: rules[0],
      warnings: ["Multiple rules fit. Pin another example or edit the rule."],
    };
  return { template: rules[0], warnings: [] };
}
