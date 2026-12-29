import { project, read } from "./engine.js";
import { extract } from "./extract.js";

// Legacy recipes are column arrays. A text recipe also describes how each
// input line becomes a row, without retaining the marked values.
export function decodeRecipe(serialized) {
  const legacy = Array.isArray(serialized);
  const { columns, input } = legacy
    ? { columns: serialized, input: null }
    : (serialized ?? {});
  if (!legacy && (serialized?.version !== 1 || input?.type !== "lines")) {
    throw Error(
      "Unsupported recipe. Choose a column array or a version 1 text recipe.",
    );
  }
  if (
    !Array.isArray(columns) ||
    columns.some((c) => typeof c?.template !== "string")
  )
    throw Error("Invalid recipe columns.");
  project(
    { keys: [], rows: [] },
    columns.map((c) => ({ name: c.name, template: "" })),
  );
  const clean = columns.map(({ name, template }) => ({ name, template }));
  if (!input) return { columns: clean, input: null };
  const { keys, literals } = input;
  if (
    !Array.isArray(keys) ||
    !keys.length ||
    keys.length > 32 ||
    new Set(keys).size !== keys.length ||
    keys.some(
      (k) => typeof k !== "string" || !k.trim() || /[\r\n{}|]/.test(k),
    ) ||
    !Array.isArray(literals) ||
    literals.length !== keys.length + 1 ||
    literals.some(
      (s, i) =>
        typeof s !== "string" ||
        /[\r\n]/.test(s) ||
        (!s.length && i > 0 && i < keys.length),
    )
  ) {
    throw Error("Invalid text extraction pattern.");
  }
  // A line pattern defines its schema, so a renamed field can be caught
  // before reading a batch. Only the recognized properties are preserved.
  project({ keys, rows: [] }, clean);
  return {
    columns: clean,
    input: { type: "lines", keys: [...keys], literals: [...literals] },
  };
}
export function encodeRecipe(columns, input) {
  const clean = columns.map(({ name, template }) => ({ name, template }));
  return input
    ? {
        version: 1,
        input: { type: "lines", keys: input.keys, literals: input.literals },
        columns: clean,
      }
    : clean;
}
export function readSource(raw, input) {
  if (!input) return read(raw);
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const { keys, rows, issues } = extract(text, input);
  if (issues.length) {
    const error = Error(
      "Check text pattern on lines " +
        issues
          .slice(0, 5)
          .map((x) => x.line)
          .join(", ") +
        ".",
    );
    error.issues = issues;
    throw error;
  }
  if (!rows.length) throw Error("Paste one matching record per line.");
  return { keys, rows };
}
// Replace a single non-blank line. Reject edits that would change how any
// field is split on replay, including ambiguous copies of separators.
export function editSourceLine(raw, input, index, values) {
  if (
    values.length !== input.keys.length ||
    values.some((v) => /[\r\n]/.test(v))
  )
    throw Error("Use one line per record.");
  const line = values.reduce(
    (s, v, i) => s + v + input.literals[i + 1],
    input.literals[0],
  );
  const { rows } = readSource(line, input);
  if (rows.length !== 1 || rows[0].some((v, i) => v !== values[i]))
    throw Error("Values conflict with the text pattern.");
  const original = raw.split("\n");
  for (let i = 0, n = 0; i < original.length; i++) {
    if (!original[i].trim()) continue;
    if (n++ === index) {
      original[i] = line;
      return original.join("\n");
    }
  }
  throw Error("Source record not found.");
}
export function describePattern(input) {
  return input.keys.reduce(
    (s, k, i) => s + "⟨" + k + "⟩" + input.literals[i + 1],
    input.literals[0],
  );
}
