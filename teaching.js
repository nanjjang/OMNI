import { render } from "./engine.js";
import { operation, candidates, MissingPart } from "./operations.js";
import { suggestedRanges, proposals } from "./piece.js";

// Group equal substitutions before searching. Each group can still hold
// multiple fields or interpretations of the same field. We only know which
// one was intended once the person has compared their predictions.
const ruleLimit = 24;
export const maxExamples = 8;
export const maxOutput = 256;

function expressions(values, target) {
  const names = new Set(candidates.map(([name]) => name));
  for (const { from, to } of suggestedRanges(values[0])) {
    const text = values[0].slice(from, to);
    const variants = ["", "upper", "lower"].filter((kind) =>
      target.includes(operation(kind ? [kind] : [])(text)),
    );
    if (!variants.length) continue;
    for (const choice of proposals(values[0], from, to)) {
      if (!choice.step || choice.start) continue;
      for (const suffix of variants)
        names.add(choice.step + (suffix ? "|" + suffix : ""));
    }
  }
  const result = [];
  for (const name of names) {
    let parts = values;
    let changed = true;
    for (const step of name.split("|")) {
      if (step === "raw") break;
      const fn = operation([step]);
      let next;
      try {
        next = parts.map((x) => fn(x));
      } catch (e) {
        if (e instanceof MissingPart || e instanceof URIError) {
          changed = false;
          break;
        }
        throw e;
      }
      if (next.every((v, i) => v === parts[i])) {
        changed = false;
        break;
      }
      parts = next;
    }
    // A field or step that did nothing in every example is not evidence
    // for an operation. No fixed offsets or generated regular expressions.
    if (
      !changed ||
      parts.some((x) => !x) ||
      (parts.every((x) => x === parts[0]) &&
        (parts[0].length < 2 ||
          !["raw", "upper", "lower", "trim"].includes(name)))
    )
      continue;
    result.push({ name, parts });
  }
  return result;
}

function substitutions(table, examples, targets, excluded) {
  const groups = new Map();
  table.keys.forEach((field, i) => {
    if (i === excluded) return;
    const values = examples.map((e) => table.rows[e.index][i]);
    if (values.some((v) => !v)) return;
    for (const { name, parts } of expressions(values, targets[0])) {
      if (!parts.every((x, n) => targets[n].includes(x))) continue;
      const k = JSON.stringify(parts);
      if (!groups.has(k)) groups.set(k, { parts, refs: [] });
      const ref = "{{" + field + (name === "raw" ? "" : "|" + name) + "}}";
      groups.get(k).refs.push(ref);
    }
  });
  return [...groups.values()].sort(
    (a, b) => b.parts[0].length - a.parts[0].length,
  );
}

// Match all outputs at once. One state is one cursor per example.
// A literal must agree exactly in every output and cannot form an extra
// field reference. Only references supplied by substitutions are allowed.
export function findRules(table, examples, excluded = -1) {
  const fail = (issue) => ({ rules: [], issue, limited: false });
  if (
    examples.length < 2 ||
    examples.length > maxExamples ||
    examples.some(
      (e) =>
        !Number.isInteger(e.index) ||
        !table.rows[e.index] ||
        typeof e.value !== "string" ||
        !e.value.trim(),
    ) ||
    new Set(examples.map((e) => e.index)).size !== examples.length
  )
    return fail("incomplete");
  const targets = examples.map((e) => e.value);
  if (targets.every((v) => v === targets[0])) return fail("constant");
  if (
    targets.some((x) => x.length > maxOutput) ||
    table.keys.length > 100 ||
    table.keys.some((k) => k.length > 256) ||
    examples.some((e) => table.rows[e.index].some((x) => x.length > 4096)) ||
    examples.reduce(
      (n, e) => n + table.rows[e.index].reduce((m, x) => m + x.length, 0),
      0,
    ) > 128000
  )
    return fail("large");
  const groups = substitutions(table, examples, targets, excluded);
  const memo = new Map();
  let fuel = 100000,
    limited = false;
  function visit(pos) {
    if (pos.every((p, i) => p === targets[i].length))
      return [{ parts: [], cost: 0, fields: 0 }];
    const key = pos.join(",");
    if (memo.has(key)) return memo.get(key);
    const paths = [];
    for (const group of groups) {
      if (--fuel < 0) {
        limited = true;
        break;
      }
      if (!group.parts.every((v, i) => targets[i].startsWith(v, pos[i])))
        continue;
      const next = pos.map((p, i) => p + group.parts[i].length);
      for (const tail of visit(next)) {
        if (tail.fields >= 12) {
          limited = true;
          continue;
        }
        paths.push({
          parts: [group, ...tail.parts],
          cost: tail.cost + 6,
          fields: tail.fields + 1,
        });
      }
    }
    const ch = targets[0][pos[0]];
    if (
      ch &&
      ch !== "{" &&
      ch !== "}" &&
      fuel >= 0 &&
      pos.every((p, i) => targets[i][p] === ch)
    ) {
      for (const tail of visit(pos.map((p) => p + 1))) {
        const parts = tail.parts.slice();
        if (typeof parts[0] === "string") parts[0] = ch + parts[0];
        else parts.unshift(ch);
        paths.push({ parts, cost: tail.cost + 1, fields: tail.fields });
      }
    }
    paths.sort((a, b) => a.cost - b.cost || a.fields - b.fields);
    if (paths.length > 8) limited = true;
    const choices = paths.slice(0, 8);
    memo.set(key, choices);
    return choices;
  }
  const paths = visit(targets.map(() => 0));
  const programs = new Set();
  const sample = {
    keys: table.keys,
    rows: examples.map((e) => table.rows[e.index]),
  };
  // Enumerate by increasing use of alternate references, so repeated
  // equal fields cannot consume the entire budget with a single alignment.
  function* expand(parts) {
    const slots = parts.filter((p) => typeof p !== "string");
    const q = [slots.map(() => 0)];
    const seen = new Set();
    for (let head = 0; head < q.length; head++) {
      const indexes = q[head];
      let k = 0;
      yield parts
        .map((p) => (typeof p === "string" ? p : p.refs[indexes[k++]]))
        .join("");
      for (let i = 0; i < slots.length; i++) {
        if (indexes[i] + 1 >= slots[i].refs.length) continue;
        const next = indexes.slice();
        next[i]++;
        const key = next.join(",");
        if (!seen.has(key)) {
          seen.add(key);
          q.push(next);
        }
      }
    }
  }
  const iterators = paths.map((p) => expand(p.parts));
  for (let round = 0; round < ruleLimit; round++) {
    let moved = false;
    for (const it of iterators) {
      const { value: template, done } = it.next();
      if (done) continue;
      moved = true;
      if (programs.size >= ruleLimit) {
        limited = true;
        break;
      }
      if (
        !programs.has(template) &&
        render(sample, template).every((x, i) => x === targets[i])
      )
        programs.add(template);
    }
    if (!moved) break;
    if (programs.size >= ruleLimit) {
      if (iterators.some((it) => !it.next().done)) limited = true;
      break;
    }
  }
  return {
    rules: [...programs],
    limited,
    issue: programs.size ? null : limited ? "large" : "unmatched",
  };
}
