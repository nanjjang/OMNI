// Match literal separators, never evaluate user text as code or regular expressions.
export function pattern(sample, spans) {
  const ordered = spans.slice().sort((a, b) => a.start - b.start);
  if (!ordered.length || ordered.length > 32)
    throw Error("Select 1–32 fields.");
  const names = new Set(),
    literals = [];
  let last = 0;
  for (const { name, start, end } of ordered) {
    if (!name.trim() || /[{}|\r\n]/.test(name) || names.has(name))
      throw Error("Choose unique names without braces or pipes.");
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < last ||
      (start === last && names.size) ||
      start >= end ||
      end > sample.length
    )
      throw Error("Leave a literal separator between fields.");
    names.add(name);
    literals.push(sample.slice(last, start));
    last = end;
  }
  literals.push(sample.slice(last));
  return { keys: [...names], literals };
}
function match(text, literals) {
  const prefix = literals[0],
    suffix = literals.at(-1);
  if (!text.startsWith(prefix) || !text.endsWith(suffix)) return null;
  const end = text.length - suffix.length;
  const values = [];
  let cursor = prefix.length;
  for (const token of literals.slice(1, -1)) {
    const at = text.indexOf(token, cursor);
    if (at < cursor || at + token.length > end) return null;
    // Repeated separators are common. Require the earliest and latest valid
    // placements of every separator to agree, otherwise cells may shift.
    values.push(text.slice(cursor, at));
    cursor = at + token.length;
  }
  if (cursor > end) return null;
  values.push(text.slice(cursor, end));
  let stop = end;
  for (let i = literals.length - 2; i > 0; i--) {
    const sep = literals[i];
    const at = text.lastIndexOf(sep, stop - sep.length);
    if (at !== cursor - sep.length) return false;
    stop = at;
    cursor = at - values[i - 1].length;
  }
  return values;
}
export function extract(text, rule) {
  if (text.length > 2000000) throw Error("Use up to 2 million characters.");
  const rows = [],
    issues = [];
  const lines = text.split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    if (rows.length + issues.length >= 100000)
      throw Error("Choose up to 100,000 nonempty lines.");
    const result = match(line, rule.literals);
    if (!result)
      issues.push({
        line: i + 1,
        reason: result === false ? "ambiguous" : "mismatch",
      });
    else rows.push(result);
  }
  return { keys: rule.keys, rows, issues };
}
export function suggest(sample) {
  if (sample.length > 8192) return [];
  const parts = [...sample.matchAll(/(?:\s+[·→/—-]\s+|\s*[|;\t]\s*)/gu)];
  if (!parts.length || parts.length > 31) return [];
  const found = [];
  let start = 0;
  for (const split of [...parts, { index: sample.length, 0: "" }]) {
    const part = sample.slice(start, split.index);
    const prefix = part.match(/^\s*([^:=]{1,30})[:=]\s*/u);
    const name = prefix?.[1]?.trim() || "Field " + (found.length + 1);
    const pos = start + (prefix?.[0].length || 0);
    if (pos < split.index) found.push({ start: pos, end: split.index, name });
    start = split.index + split[0].length;
  }
  return found;
}
