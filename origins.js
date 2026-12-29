import { operation } from "./operations.js";

// Mark only source text we can locate exactly, even when a part repeats.
// If multiple rules give this answer, don't imply one origin is certain.
export function locate(text, steps) {
  const [op, n, d] = (steps[0] || "raw").split(":");
  if (op === "take") {
    const chars = Array.from(text);
    const start = Number(n) - 1;
    const stop = start + Number(d);
    if (stop > chars.length) return [];
    return [
      [
        chars.slice(0, start).join("").length,
        chars.slice(0, stop).join("").length,
      ],
    ];
  }
  if (op === "trim")
    return text.trim()
      ? [[text.length - text.trimStart().length, text.trimEnd().length]]
      : [];
  if (op === "digits")
    return Array.from(text.matchAll(/[0-9]+/g), (m) => [
      m.index,
      m.index + m[0].length,
    ]);
  if (op === "number" || op === "word") {
    const re = op === "number" ? /\p{N}+/gu : /[\p{L}\p{M}]+/gu;
    const hit = Array.from(text.matchAll(re))[Number(n) - 1];
    return hit ? [[hit.index, hit.index + hit[0].length]] : [];
  }
  if (op === "part") {
    const delimiter = decodeURIComponent(d);
    const tokens = text.split(delimiter);
    const i = Number(n) > 0 ? Number(n) - 1 : tokens.length + Number(n);
    const from = tokens
      .slice(0, i)
      .reduce((offset, value) => offset + value.length + delimiter.length, 0);
    if (!tokens[i]) return [];
    return [[from, from + tokens[i].length]];
  }
  if (op === "first" || op === "last" || op === "user" || op === "domain") {
    const part = operation([op])(text);
    if (!part) return [];
    const index =
      op === "last" || op === "domain"
        ? text.lastIndexOf(part)
        : text.indexOf(part);
    return [[index, index + part.length]];
  }
  return [[0, text.length]];
}
export function originHighlights(record, chosen, all) {
  const readings = chosen.map((template) => {
    const spans = new Set();
    for (const [token, ref] of template.matchAll(/\{\{([^{}]+)\}\}/g)) {
      if (all.every((t) => t.includes(token))) continue;
      const [field, ...steps] = ref.split("|");
      const source = record.get(field);
      if (source == null || source.length > 220) continue;
      for (const [from, to] of locate(source, steps))
        spans.add(JSON.stringify([field, from, to]));
    }
    return spans;
  });
  if (!readings.length) return [];
  return [...readings[0]]
    .filter((k) => readings.every((s) => s.has(k)))
    .map((k) => JSON.parse(k));
}
export function differingParts(answers) {
  const units = answers.map((value) => Array.from(value));
  let start = 0,
    end = 0;
  while (
    units[0][start] != null &&
    units.every((a) => a[start] === units[0][start])
  )
    start++;
  while (
    units.every(
      (a) =>
        a.length > start + end &&
        a[a.length - end - 1] === units[0][units[0].length - end - 1],
    )
  )
    end++;
  return units.map((a) => [
    a.slice(0, start).join(""),
    a.slice(start, a.length - end).join(""),
    a.slice(a.length - end).join(""),
  ]);
}
