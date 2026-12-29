import { operation, separators, MissingPart } from "./operations.js";

export function suggestedRanges(text) {
  const ranges = [];
  for (const pattern of [
    /[\p{L}\p{M}\p{N}]+/gu,
    /\p{N}+/gu,
    /[\p{L}\p{M}]+/gu,
  ]) {
    for (const m of text.matchAll(pattern)) {
      if (ranges.length >= 12) break;
      const from = m.index,
        to = from + m[0].length;
      if (m[0] !== text && !ranges.some((p) => p.from === from && p.to === to))
        ranges.push({ from, to });
    }
  }
  return ranges.sort((a, b) => a.from - b.from || b.to - a.to);
}

// Infer only rules that reproduce the exact selected occurrence. The 004
// in "004-004" must be distinguishable by its position, not just its text.
export function proposals(text, from, to) {
  const selected = text.slice(from, to);
  if (!selected || selected.isWellFormed?.() === false) return [];
  const choices = [];
  const add = (step, detail = {}) => {
    const steps = step ? step.split("|") : [];
    if (operation(steps)(text) === selected)
      choices.push({ step, steps, ...detail });
  };
  if (from === 0 && to === text.length) add("");
  for (const delimiter of separators) {
    if (!text.includes(delimiter) || selected.includes(delimiter)) continue;
    const left = text.slice(0, from),
      right = text.slice(to);
    const leftTrim = left.trimEnd(),
      rightTrim = right.trimStart();
    const trimmed =
      delimiter !== " " &&
      delimiter !== "\t" &&
      (leftTrim !== left || rightTrim !== right);
    const prefix = trimmed ? leftTrim : left,
      suffix = trimmed ? rightTrim : right;
    if (
      (prefix && !prefix.endsWith(delimiter)) ||
      (suffix && !suffix.startsWith(delimiter))
    )
      continue;
    const i = prefix.split(delimiter).length;
    const j = suffix.split(delimiter).length;
    for (const part of i <= j ? [i, -j] : [-j, i]) {
      if (Math.abs(part) > 999) continue;
      add(
        "part:" +
          part +
          ":" +
          encodeURIComponent(delimiter) +
          (trimmed ? "|trim" : ""),
        { delimiter, part, trimmed },
      );
    }
  }
  for (const [kind, pattern] of [
    ["number", /\p{N}+/gu],
    ["word", /[\p{L}\p{M}]+/gu],
  ]) {
    let i = 0;
    for (const match of text.matchAll(pattern)) {
      if (++i > 999 || match.index > from) break;
      if (match.index === from && match[0] === selected)
        add(kind + ":" + i, { kind, group: i });
    }
  }
  const start = Array.from(text.slice(0, from)).length + 1;
  const length = Array.from(selected).length;
  if (start <= 9999 && length <= 9999)
    add("take:" + start + ":" + length, { start, length });
  return choices;
}

export function expression(key, choice, post) {
  const steps = [...choice.steps, ...(post ? [post] : [])];
  return "{{" + [key, ...steps].join("|") + "}}";
}

// Compare on actual records that distinguish the interpretations. Sampling
// only chooses illustrative previews. Applying still evaluates every record.
export function compareChoices(table, column, index, choices, post) {
  const fns = choices.map((c) =>
    operation([...c.steps, ...(post ? [post] : [])]),
  );
  const n = table.rows.length;
  const seen = new Set();
  const results = [];
  for (let i = 0; i < Math.min(n, 64); i++) {
    const position =
      (index +
        (n <= 64 || i < 16 ? i : 16 + Math.floor(((i - 16) * (n - 16)) / 48))) %
      n;
    if (seen.has(position)) continue;
    seen.add(position);
    const input = table.rows[position][column];
    if (position !== index && input.length > 8192) continue;
    const values = fns.map((fn) => {
      try {
        return fn(input);
      } catch (error) {
        if (error instanceof MissingPart) return null;
        throw error;
      }
    });
    const score = new Set(values).size * 2 + Number(values.includes(null));
    results.push({ position, input, values, score });
  }
  const first = results.shift();
  results.sort((a, b) => b.score - a.score);
  return [first, ...results.slice(0, 4)];
}
