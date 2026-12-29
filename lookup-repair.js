import { buildIndex } from "./compare.js";
import { scanLookupSteps } from "./lookup.js";
import { output } from "./engine.js";

// Only offer a second key when it resolves every duplicate in the reference.
// The counters are from a full scan, not just the two rows in the error.
export function* possibleKeys(left, reference, rule, problem) {
  if (!left || rule.on.length !== 1 || problem.reason !== "Duplicate")
    return [];
  const first = rule.on[0];
  const shared = new Set(left.keys.filter((k) => k !== first.left));
  const candidates = [];
  for (const [index, name] of reference.keys.entries()) {
    if (name === first.right || !shared.has(name)) continue;
    if (
      reference.rows[problem.first - 1][index] ===
      reference.rows[problem.second - 1][index]
    )
      continue;
    candidates.push(name);
    if (candidates.length === 12) break;
  }
  const options = [];
  for (const name of candidates) {
    const pair = { left: name, right: name };
    try {
      const index = yield* buildIndex(
        reference,
        [first.right, name],
        0,
        "right",
      );
      const plan = yield* scanLookupSteps(left, {
        reference,
        index,
        selected: [],
        lookup: { on: [first, pair], fields: [] },
      });
      if (plan.matched)
        options.push({ pair, matched: plan.matched, total: left.rows.length });
    } catch (error) {
      if (!["Duplicate", "Missing"].includes(error.reason)) throw error;
    }
    yield;
  }
  return options.sort((a, b) => b.matched - a.matched).slice(0, 3);
}

// A repair list contains the original row numbers and key values only.
// Chunked CSV serialization uses the regular spreadsheet formula guard.
export function* missingKeys(plan) {
  const names = plan.lookup.on.map((pair) => pair.left);
  let header = "Source row";
  for (let n = 2; names.includes(header); n++)
    header = "Source row (" + n + ")";
  const keys = [header, ...names];
  const columns = names.map((k) => plan.left.keys.indexOf(k));
  const parts = ["\uFEFF"];
  let rows = [],
    offset = 0;
  function append() {
    parts.push(output({ keys, rows }, "csv", offset, plan.missing));
    offset += rows.length;
    rows = [];
  }
  for (const [i, match] of plan.matches.entries()) {
    if (match < 0) {
      rows.push([
        String(i + 1),
        ...columns.map((index) => plan.left.rows[i][index]),
      ]);
      if (rows.length === 1024) append();
    }
    if ((i & 1023) === 1023) yield i + 1;
  }
  if (rows.length) append();
  return new Blob(parts, { type: "text/csv;charset=utf-8" });
}
