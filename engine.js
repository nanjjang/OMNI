import Papa from "papaparse";
const fail = (m) => {
  throw Error(m);
};
export function read(raw) {
  if (raw.length > 32_000_000)
    fail("Use up to 32 million characters per table.");
  const s = raw.replace(/^\uFEFF/, "").replace(/[\r\n]+$/, "");
  if (!s.trim()) fail("Paste CSV, TSV or a JSON array to begin.");
  let keys, rows;
  if (/^\s*[\[{]/.test(s)) {
    let data;
    try {
      data = parseJSON(s);
    } catch (error) {
      const lines = s.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2 || !lines.every((l) => l.trim().startsWith("{")))
        throw error;
      data = lines.map((l) => parseJSON(l));
    }
    const records = Array.isArray(data) ? data : [data];
    if (!records.every((x) => x && typeof x === "object" && !Array.isArray(x)))
      fail("Expected JSON objects.");
    keys = [...new Set(records.flatMap(Object.keys))];
    if (records.length * keys.length > 2000000)
      fail("JSON expands to more than two million cells.");
    rows = records.map((r) =>
      keys.map((k) =>
        !Object.hasOwn(r, k) || r[k] == null
          ? ""
          : typeof r[k] === "object"
            ? JSON.stringify(r[k])
            : String(r[k]),
      ),
    );
  } else if (s.includes("|") && parseMarkdown(s)) {
    [keys, ...rows] = parseMarkdown(s);
  } else {
    const p = Papa.parse(s, {
      skipEmptyLines: true,
      delimitersToGuess: [",", "\t", ";", "|"],
    });
    const error = p.errors.find((x) => x.code !== "UndetectableDelimiter");
    if (error) fail(error.message);
    [keys, ...rows] = p.data;
  }
  if (rows.length * keys.length > 2_000_000)
    fail("Use a table with up to two million cells.");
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
  if (example.length > 8192 || keys.length > 500)
    return {
      template: "",
      warnings: [
        "Use a shorter example and at most 500 fields, or edit the rule.",
      ],
      conflicts: [],
    };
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
    conflicts = [];
  const values = [...choices.keys()].sort((a, b) => b.length - a.length);
  for (let i = 0; i < example.length;) {
    const v = values.find((v) => example.startsWith(v, i));
    if (!v) {
      template += example[i++];
      continue;
    }
    const refs = [...choices.get(v).values()];
    if (refs.length > 1) {
      conflicts.push({
        value: v,
        start: template.length,
        refs,
        warning: "Ambiguous “" + v + "” → " + refs.join(" or "),
      });
      template += v;
    } else template += refs[0];
    i += v.length;
  }
  return { template, warnings: conflicts.map((c) => c.warning), conflicts };
}
function compile(keys, template, count, budget) {
  const charge = (n) => {
    budget.remaining -= n;
    if (budget.remaining < 0)
      fail(
        "Projected text exceeds 32 million characters. Split the file or shorten the rule.",
      );
  };
  const pattern = /\{\{([^{}]+)\}\}/g;
  const staticText = template.replace(pattern, "");
  charge(staticText.length * count);
  if (/[{}]{2}/.test(staticText)) fail("Incomplete field reference.");
  const parts = [];
  let cursor = 0;
  for (const match of template.matchAll(pattern)) {
    const [token, expr] = match;
    budget.substitutions -= count;
    if (budget.substitutions < 0)
      fail(
        "Rule needs more than eight million field substitutions. Split the table.",
      );
    const [key, op = "raw", extra] = expr.split("|");
    const i = keys.indexOf(key);
    if (i < 0 || !Object.hasOwn(ops, op) || extra !== undefined)
      fail("Unknown field or operation in " + token);
    const prefix = template.slice(cursor, match.index);
    const operation = ops[op];
    parts.push({ prefix, operation, i });
    cursor = match.index + token.length;
  }
  const suffix = template.slice(cursor);
  if (!parts.length) return () => suffix;
  return (row) => {
    let out = "";
    for (const part of parts) {
      const value = part.operation(row[part.i]);
      charge(value.length);
      out += part.prefix + value;
    }
    return out + suffix;
  };
}
export function render(
  { keys, rows },
  template,
  budget = { remaining: 32_000_000, substitutions: 8_000_000 },
) {
  return rows.map(compile(keys, template, rows.length, budget));
}
// Compile references once. All blocks of the same projection share one budget.
export function projection(table, spec) {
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
  if (table.rows.length * spec.length > 2_000_000)
    fail("Output exceeds two million cells. Split the table.");
  const budget = { remaining: 32_000_000, substitutions: 8_000_000 };
  const cols = spec.map((c) =>
    compile(table.keys, c.template, table.rows.length, budget),
  );
  return {
    keys: spec.map((c) => c.name),
    transform: (row) => cols.map((column) => column(row)),
  };
}
export function project(table, spec) {
  const { keys, transform } = projection(table, spec);
  return { keys, rows: table.rows.map(transform) };
}
export function output({ keys, rows }, fmt, offset = 0, total = rows.length) {
  const first = offset === 0,
    last = offset + rows.length === total;
  const newline = first ? "" : "\n";
  if (
    (fmt === "jsonl" || fmt === "json") &&
    keys.reduce((n, k) => n + k.length, 0) * total > 32_000_000
  )
    fail(
      "JSON field names exceed 32 million characters. Shorten the names or split the table.",
    );
  if (fmt === "jsonl")
    return (
      newline +
      rows
        .map((r) =>
          JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, r[i]]))),
        )
        .join("\n")
    );
  if (fmt === "html") {
    const escape = (s) =>
      s
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replace(/\r\n?|\n/g, "<br>");
    const tr = (row, tag) =>
      "<tr>" +
      row.map((x) => "<" + tag + ">" + escape(x) + "</" + tag + ">").join("") +
      "</tr>";
    return (
      (first
        ? '<!doctype html><meta charset="utf-8"><title>OMNI export</title><style>body{font:16px system-ui}table{border-collapse:collapse}th,td{padding:8px 12px;border:1px solid #ddd;white-space:pre-wrap}th{background:#143c32;color:white}</style><table><thead>' +
          tr(keys, "th") +
          "</thead><tbody>"
        : "") +
      rows.map((r) => tr(r, "td")).join("") +
      (last ? "</tbody></table>" : "")
    );
  }
  if (fmt === "json") {
    const json = JSON.stringify(
      rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]]))),
      null,
      2,
    );
    return (
      (first ? "" : ",") + json.slice(first ? 0 : 1, last ? json.length : -2)
    );
  }
  if (fmt === "md")
    return (
      newline +
      (first ? [keys, keys.map(() => "---"), ...rows] : rows)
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
        .join("\n")
    );
  if (fmt === "txt") return newline + rows.map((r) => r.join("\t")).join("\n");
  if (!["tsv", "csv"].includes(fmt)) fail("Unknown format.");
  return (
    (first ? "" : "\r\n") +
    Papa.unparse(first ? [keys, ...rows] : rows, {
      delimiter: fmt === "csv" ? "," : "\t",
      escapeFormulae: /^[\s]*[=+\-@]|^[\t\r\n]/,
    })
  );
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

function parseMarkdown(s) {
  const lines = s.trim().split(/\r?\n/);
  function cells(line) {
    const row = [""];
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "\\" && ["\\", "|"].includes(line[i + 1]))
        row[row.length - 1] += line[++i];
      else if (line[i] === "|") row.push("");
      else row[row.length - 1] += line[i];
    }
    if (!row[0].trim()) row.shift();
    if (row.length && !row.at(-1).trim()) row.pop();
    return row.map((v) => v.trim().replace(/<br\s*\/?>/gi, "\n"));
  }
  const separator = cells(lines[1] || "");
  if (!separator.length || !separator.every((x) => /^:?-{3,}:?$/.test(x)))
    return null;
  return [cells(lines[0]), ...lines.slice(2).map(cells)];
}

function parseJSON(s) {
  return JSON.parse(s, (_, value, context) => {
    if (typeof value !== "number") return value;
    if (context?.source !== undefined) {
      if (typeof JSON.rawJSON === "function")
        return JSON.rawJSON(context.source);
      return context.source;
    }
    if (
      !Number.isFinite(value) ||
      (Number.isInteger(value) && !Number.isSafeInteger(value))
    )
      fail(
        "Quote large JSON numbers or use a browser with JSON source support.",
      );
    return value;
  });
}
