import { buildIndex } from "./compare.js";
import { finish } from "./steps.js";

// A link stores only column names and the decision about missing matches.
// Source rows, example values, file names and lookup indexes never travel.
function name(text) {
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 512 ||
    /[{}|\r\n]/.test(text)
  )
    throw Error(
      "Choose a column name without braces, pipes or newlines (512 characters maximum).",
    );
  return text;
}
function unique(names) {
  return new Set(names).size === names.length;
}
export function checkedLookup(draft) {
  if (!Array.isArray(draft?.on) || draft.on.length < 1 || draft.on.length > 2)
    throw Error("Choose one or two pairs of key columns.");
  if (
    !Array.isArray(draft.fields) ||
    !draft.fields.length ||
    draft.fields.length > 100
  )
    throw Error("Choose between one and 100 columns to bring over.");
  const on = draft.on.map((pair) => ({
    left: name(pair?.left),
    right: name(pair?.right),
  }));
  const fields = draft.fields.map((field) => ({
    from: name(field?.from),
    as: name(field?.as),
  }));
  if (!unique(on.map((x) => x.left)) || !unique(on.map((x) => x.right)))
    throw Error("Use different columns for the two keys.");
  if (
    !unique(fields.map((x) => x.from)) ||
    !unique([...fields.map((x) => x.as), ...on.map((x) => x.left)])
  )
    throw Error("Give each new column a unique name.");
  if (!["stop", "blank"].includes(draft.unmatched))
    throw Error("Choose how to handle missing matches.");
  return { on, fields, unmatched: draft.unmatched };
}
export function lookupHeaders(requested, lookup) {
  if (!lookup) return requested;
  const added = new Set(lookup.fields.map((x) => x.as));
  return [
    ...new Set([
      ...lookup.on.map((x) => x.left),
      ...requested.filter((x) => !added.has(x)),
    ]),
  ];
}
export function referenceHeaders(lookup) {
  return [
    ...new Set([
      ...lookup.on.map((x) => x.right),
      ...lookup.fields.map((x) => x.from),
    ]),
  ];
}
function locate(table, field, side) {
  const at = table.keys.indexOf(field);
  if (at === -1)
    throw Object.assign(
      Error(
        (side === "left" ? "Source" : "Reference") +
          " needs a column named " +
          field +
          ".",
      ),
      { reason: "Header", side, key: field },
    );
  return at;
}
export function* referenceSteps(reference, draft) {
  if (!reference)
    throw Object.assign(Error("Add the reference table to run this rule."), {
      reason: "Reference",
    });
  const lookup = checkedLookup(draft);
  const right = lookup.on.map((pair) => pair.right);
  for (const k of right) locate(reference, k, "right");
  const selected = lookup.fields.map((field) =>
    locate(reference, field.from, "right"),
  );
  const index = yield* buildIndex(reference, right, 0, "right");
  return { reference, lookup, index, selected };
}

// buildIndex rejects missing or duplicate reference keys, even when the
// problem occurs after the preview. Left-side keys may repeat freely.
export function* scanLookupSteps(left, prepared) {
  const { reference, lookup, index, selected } = prepared;
  const positions = lookup.on.map((pair) => locate(left, pair.left, "left"));
  const keys = [...left.keys, ...lookup.fields.map((field) => field.as)];
  const conflict = lookup.fields.find((field) => left.keys.includes(field.as));
  if (conflict)
    throw Object.assign(
      Error(
        "The source already contains " +
          conflict.as +
          ". Rename the new column.",
      ),
      { reason: "Collision", key: conflict.as },
    );
  if (left.rows.length * keys.length > 2_000_000)
    throw Error("Linking these tables would exceed two million cells.");
  const matches = new Int32Array(left.rows.length);
  const used = new Uint8Array(reference.rows.length);
  let matched = 0,
    unused = used.length,
    firstMissing = -1,
    characters = 0;
  for (let i = 0; i < left.rows.length; i++) {
    const row = left.rows[i];
    const a = row[positions[0]],
      b = positions.length > 1 ? row[positions[1]] : null;
    // The index uses raw single keys and unambiguous JSON tuples.
    const key =
      !a.trim() || (b !== null && !b.trim())
        ? null
        : b === null
          ? a
          : JSON.stringify([a, b]);
    const hit = key === null ? undefined : index.get(key);
    if (hit === undefined) {
      matches[i] = -1;
      if (firstMissing === -1) firstMissing = i;
    } else {
      matches[i] = hit;
      matched++;
      if (!used[hit]) {
        used[hit] = 1;
        unused--;
      }
      for (const j of selected) characters += reference.rows[hit][j].length;
      if (characters > 32_000_000)
        throw Error(
          "Added values exceed 32 million characters. Choose fewer columns or split the table.",
        );
    }
    if ((i & 1023) === 1023) yield reference.rows.length + i + 1;
  }
  return {
    left,
    reference,
    lookup,
    keys,
    selected,
    matches,
    matched,
    missing: matches.length - matched,
    firstMissing,
    unused,
  };
}
export function lookupWarning(plan) {
  if (!plan.missing || (plan.matched && plan.lookup.unmatched === "blank"))
    return null;
  const row = plan.firstMissing + 1;
  const message = !plan.matched
    ? "No rows match. Check the key columns."
    : plan.missing + " unmatched source rows. First at row " + row + ".";
  return Object.assign(Error(message), {
    reason: "Unmatched",
    missing: plan.missing,
    matched: plan.matched,
    first: row,
  });
}
export function additions(plan, row) {
  const record = plan.reference.rows[plan.matches[row]];
  return plan.selected.map((index) => (record ? record[index] : ""));
}
export function* mergeLookupSteps(plan) {
  const issue = lookupWarning(plan);
  if (issue) throw issue;
  const rows = new Array(plan.matches.length);
  for (let i = 0; i < rows.length; i++) {
    rows[i] = plan.left.rows[i].concat(additions(plan, i));
    if ((i & 1023) === 1023)
      yield plan.reference.rows.length + rows.length + i + 1;
  }
  return { keys: plan.keys, rows };
}
export function* linkedSteps(source, prepared) {
  const plan = yield* scanLookupSteps(source, prepared);
  return yield* mergeLookupSteps(plan);
}
export function linkTables(source, reference, draft) {
  return finish(linkedSteps(source, finish(referenceSteps(reference, draft))));
}

// A suggestion only sets the controls. Inspecting the full tables and
// explicitly accepting the result is always required.
export function suggestKeys(left, right) {
  const clean = (s) => s.normalize("NFKC").trim().toLowerCase();
  const candidates = [];
  const leftWidth = Math.min(left.keys.length, 96),
    rightWidth = Math.min(right.keys.length, 96);
  const samples = left.rows.slice(
    0,
    Math.min(200, Math.ceil(10000 / leftWidth)),
  );
  const rightSample = right.rows.slice(
    0,
    Math.min(8192, Math.ceil(160000 / rightWidth)),
  );
  const names = left.keys.slice(0, leftWidth).map(clean);
  for (let j = 0; j < rightWidth; j++) {
    const values = new Set();
    for (const row of rightSample) if (row[j].trim()) values.add(row[j]);
    const header = clean(right.keys[j]);
    for (let i = 0; i < leftWidth; i++) {
      let hits = 0;
      for (const row of samples) if (values.has(row[i])) hits++;
      const similar = names[i] === header;
      if (!hits && !similar) continue;
      // A look-alike heading with no overlapping values should not win
      // over a full match under a different heading.
      const score =
        (hits / samples.length) * 10 +
        Number(similar) * 2 +
        Number(values.size === rightSample.length);
      candidates.push({ left: left.keys[i], right: right.keys[j], score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  if (!candidates.length || candidates[0].score === candidates[1]?.score)
    return [];
  return [{ left: candidates[0].left, right: candidates[0].right }];
}
