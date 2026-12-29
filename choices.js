import { operation } from "./operations.js";

// Find a record that actually distinguishes the competing fields. Prefer
// distinct nonempty values and preserve row order when scores are tied.
export function contrast(table, conflict, pinned = {}, current = -1) {
  const fields = conflict.refs.map((ref) => {
    const [name, ...steps] = ref.slice(2, -2).split("|");
    return {
      name,
      op: steps.join(" → ") || "raw",
      apply: operation(steps),
      index: table.keys.indexOf(name),
    };
  });
  if (fields.some((f) => f.index < 0)) return null;
  const limit = Math.min(12000, Math.max(1, Math.floor(50000 / fields.length)));
  const n = table.rows.length;
  let best = null;
  // Walk adjacent rows first, then sample across long inputs.
  for (let i = 0; i < Math.min(n, limit); i++) {
    const near = Math.floor(limit / 2);
    const step =
      n <= limit || i < near
        ? i + 1
        : near + 1 + Math.floor(((i - near) * (n - near)) / (limit - near));
    const index = (current + step) % n;
    if (index === current || Object.hasOwn(pinned, index)) continue;
    const row = table.rows[index];
    const values = fields.map((f) => f.apply(row[f.index]));
    const distinct = new Set(values).size;
    if (distinct < 2) continue;
    const score = distinct * 2 + (values.every(Boolean) ? 1 : 0);
    if (!best || score > best.score) best = { index, values, score };
    if (score === fields.length * 2 + 1) break;
  }
  return { fields, index: best?.index ?? null, values: best?.values ?? [] };
}
export function choose(column, ref) {
  const [first, ...rest] = column.conflicts;
  if (!first || !first.refs.includes(ref))
    throw Error("Select a suggested field.");
  const { start, value } = first;
  if (column.template.slice(start, start + value.length) !== value)
    throw Error("Rule changed. Enter the example again.");
  const template =
    column.template.slice(0, start) +
    ref +
    column.template.slice(start + value.length);
  const conflicts = rest.map((c) => ({
    ...c,
    start: c.start + ref.length - value.length,
  }));
  return { template, conflicts, warnings: conflicts.map((c) => c.warning) };
}
