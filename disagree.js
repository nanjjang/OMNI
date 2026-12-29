import { projection, render } from "./engine.js";

// Find a revealing row without materializing a second table for each
// candidate. Keep one witness each time an equivalence class splits.
// Even if a once-promising program fails on a later row, the survivors
// still have a witness for every distinct pair. Memory is bounded by the
// number of rules, not the number of rows.
function score(groups, count) {
  const size = groups.size ?? groups.length;
  if (size < 2) return 0;
  let squares = 0;
  for (const n of groups.values()) squares += n * n;
  return 2 * size + 1 - squares / (count * count);
}

export function predictions(table, rules, index) {
  const row = { keys: table.keys, rows: [table.rows[index]] };
  const groups = new Map();
  for (const template of rules) {
    const value = render(row, template)[0];
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(template);
  }
  return [...groups].map(([value, rules]) => ({ value, rules }));
}

export function* compareRules(table, rules) {
  const failed = [];
  let active = [];
  for (const template of rules) {
    try {
      const { transform } = projection(table, [{ name: "value", template }]);
      active.push({ template, transform, family: 0 });
    } catch (error) {
      failed.push({ template, error });
    }
  }
  const witness = new Set();
  let best = -1,
    quality = 0;
  const counts = new Map();
  let familyCount = 1;
  for (let n = 0; n < table.rows.length && active.length; n++) {
    if (n && n % 256 === 0) yield n;
    counts.clear();
    let changed = false;
    for (const candidate of active) {
      try {
        candidate.value = candidate.transform(table.rows[n], n)[0];
        counts.set(candidate.value, (counts.get(candidate.value) || 0) + 1);
      } catch (error) {
        failed.push({ template: candidate.template, error });
        candidate.failed = true;
        changed = true;
      }
    }
    if (changed) {
      active = active.filter((c) => !c.failed);
      if (best >= 0) witness.add(best);
      quality = 0;
      best = -1;
      familyCount = new Set(active.map((c) => c.family)).size;
    }
    if (counts.size < 2) continue;
    const rank = score(counts, active.length);
    if (rank > quality) {
      best = n;
      quality = rank;
    }
    if (familyCount === active.length) continue;
    const remap = new Map();
    let next = 0;
    for (const c of active) {
      if (!remap.has(c.family)) remap.set(c.family, new Map());
      const values = remap.get(c.family);
      if (!values.has(c.value)) values.set(c.value, next++);
      c.family = values.get(c.value);
    }
    if (next > familyCount) witness.add(n);
    familyCount = next;
  }
  if (best >= 0) witness.add(best);
  const valid = active.map((c) => c.template);
  let question = null;
  quality = 0;
  for (const index of [...witness].sort((a, b) => a - b)) {
    const answers = predictions(table, valid, index);
    const rank = score(
      answers.map((a) => a.rules.length),
      valid.length,
    );
    if (rank > quality) {
      question = { index, answers };
      quality = rank;
    }
  }
  return { valid, failed, question };
}
