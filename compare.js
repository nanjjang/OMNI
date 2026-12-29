import { finish } from "./steps.js";

// A key is either the original exact string or a tuple of exact strings.
// Joining with a delimiter would silently equate ["a/b","c"] and ["a","b/c"].
function coordinates(table, names) {
  if (!names.length || new Set(names).size !== names.length)
    throw Error("Choose distinct key columns.");
  const positions = names.map((k) => table.keys.indexOf(k));
  if (positions.includes(-1)) throw Error("Choose a key column.");
  return positions;
}
export function* buildIndex(table, names, offset, side) {
  const positions = coordinates(table, names);
  const map = new Map();
  function invalid(reason, key, first, second) {
    const error = Error(
      reason +
        " key in " +
        key +
        " at row " +
        first +
        (second ? " and " + second : ""),
    );
    Object.assign(error, { reason, key, first, second, side });
    throw error;
  }
  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];
    const parts = positions.map((p, n) => {
      if (!row[p].trim()) invalid("Missing", names[n], i + 1);
      return row[p];
    });
    const id = parts.length === 1 ? parts[0] : JSON.stringify(parts);
    if (map.has(id))
      invalid("Duplicate", names.join(" + "), map.get(id) + 1, i + 1);
    map.set(id, i);
    if ((i & 1023) === 1023) yield offset + i + 1;
  }
  return map;
}

export function reconcile(left, right, keyA, keyB) {
  return finish(reconcileSteps(left, right, keyA, keyB));
}
export function* reconcileSteps(left, right, keyA, keyB) {
  const aKeys = [].concat(keyA),
    bKeys = [].concat(keyB);
  if (aKeys.length !== bKeys.length) throw Error("Pair each key column.");
  const n = left.rows.length,
    m = right.rows.length;
  const a = yield* buildIndex(left, aKeys, 0, "left");
  const b = yield* buildIndex(right, bKeys, n, "right");
  const names = new Set(left.keys);
  const positions = new Map(left.keys.map((k, i) => [k, i]));
  const columns = [];
  const rightPositions = new Map(right.keys.map((k, i) => [k, i]));
  const map = left.keys.map((name) => {
    const pair = aKeys.indexOf(name);
    return pair >= 0
      ? rightPositions.get(bKeys[pair])
      : bKeys.includes(name)
        ? -1
        : (rightPositions.get(name) ?? -1);
  });
  const sharedColumns = [];
  for (const [j, key] of right.keys.entries()) {
    if (bKeys.includes(key)) continue;
    let alias = key,
      k = 2;
    while (names.has(alias)) alias = key + " (" + k++ + ")";
    names.add(alias);
    const i = aKeys.includes(key) ? -1 : (positions.get(key) ?? -1);
    columns.push({ key, i, j });
    if (i !== -1) sharedColumns.push({ key, i, j });
  }
  const changes = [],
    locations = [];
  const paired = new Int32Array(n).fill(-1);
  let matched = 0,
    leftOnly = 0,
    rightOnly = 0,
    changed = 0;
  const add = (
    key,
    status,
    i,
    j,
    field = "",
    pos = -1,
    before = "",
    after = "",
  ) => {
    changes.push([key, status, field, before, after]);
    locations.push({ i, j, pos });
  };
  for (const [id, i] of a) {
    const j = b.get(id);
    if (j === undefined) {
      leftOnly++;
      add(id, "left only", i, -1);
    } else {
      paired[i] = j;
      matched++;
      const row = left.rows[i],
        other = right.rows[j];
      let different = false;
      for (const col of sharedColumns) {
        if (row[col.i] === other[col.j]) continue;
        different = true;
        add(id, "changed", i, j, col.key, col.i, row[col.i], other[col.j]);
      }
      if (different) changed++;
    }
    if ((i & 1023) === 1023) yield n + m + i + 1;
  }
  for (const [id, j] of b) {
    if (!a.has(id)) {
      rightOnly++;
      add(id, "right only", -1, j);
    }
    if ((j & 1023) === 1023) yield 2 * n + m + j + 1;
  }
  const aligned = (j) => map.map((p) => (p < 0 ? "" : right.rows[j][p]));
  return {
    keyNames: aKeys,
    diff: {
      keys: ["Key", "Status", "Field", "Before", "After"],
      rows: changes,
    },
    matched,
    leftOnly,
    rightOnly,
    changed,
    locations,
    left,
    right,
    aligned,
    shared: sharedColumns.map((c) => c.key),
    exclusive: columns.filter((c) => c.i < 0).map((c) => c.key),
    // A comparison should remain usable when the side-by-side join would
    // exceed the cell limit. Only allocate it on an explicit export.
    get merged() {
      if (names.size * n > 2_000_000)
        throw Error(
          "Joined workbook exceeds two million cells. Split the files.",
        );
      return {
        keys: [...names],
        rows: left.rows.map((row, i) => {
          const other = right.rows[paired[i]];
          return [...row, ...columns.map((c) => other?.[c.j] ?? "")];
        }),
      };
    },
  };
}

// Decisions refer to original diff indices, never to a page or search order.
// Only the reviewed workbook changes. Retain source order and append incoming
// records in the second file's order even when selected in reverse order.
export function reviewed(report, selected) {
  const { left, diff, locations, aligned } = report;
  const rows = left.rows.slice();
  const copies = new Set();
  let count = rows.length;
  const extras = [];
  for (let index = 0; index < locations.length; index++) {
    if (!selected.has(index)) continue;
    const { i, j, pos } = locations[index];
    if (i < 0) {
      extras.push(j);
      count++;
    } else if (j < 0) {
      rows[i] = null;
      count--;
    } else {
      if (!copies.has(i)) {
        rows[i] = rows[i].slice();
        copies.add(i);
      }
      rows[i][pos] = diff.rows[index][4];
    }
  }
  if (!count) throw Error("Keep at least one record in the reviewed file.");
  if (count * left.keys.length > 2_000_000)
    throw Error(
      "Reviewed workbook exceeds two million cells. Split the files.",
    );
  const result = rows.filter(Boolean);
  for (const j of extras) result.push(aligned(j));
  return { keys: left.keys, rows: result };
}
