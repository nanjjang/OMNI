// Exact key matching. Empty or repeated keys are never silently collapsed.
export function reconcile(left, right, keyA, keyB) {
  function index(table, key) {
    const position = table.keys.indexOf(key);
    if (position < 0) throw Error("Choose a key column.");
    const map = new Map();
    table.rows.forEach((row, i) => {
      const id = row[position];
      if (!id.trim())
        throw Error("Missing key in " + key + " at row " + (i + 1));
      if (map.has(id))
        throw Error(
          "Duplicate key in " +
            key +
            " at rows " +
            (map.get(id).i + 1) +
            " and " +
            (i + 1),
        );
      map.set(id, { row, i });
    });
    return map;
  }
  const a = index(left, keyA),
    b = index(right, keyB);
  const keys = [...left.keys],
    columns = [];
  right.keys.forEach((key, j) => {
    if (key === keyB) return;
    const name = key;
    let next = name,
      n = 2;
    while (keys.includes(next)) next = name + " (" + n++ + ")";
    keys.push(next);
    columns.push({ key, j, i: key === keyA ? -1 : left.keys.indexOf(key) });
  });
  const rows = [],
    changes = [];
  let matched = 0,
    leftOnly = 0,
    rightOnly = 0,
    changed = 0;
  for (const [id, { row }] of a) {
    const other = b.get(id)?.row;
    rows.push([...row, ...columns.map((c) => other?.[c.j] ?? "")]);
    if (!other) {
      leftOnly++;
      changes.push([id, "left only", "", "", ""]);
      continue;
    }
    matched++;
    let different = false;
    for (const { key, i, j } of columns) {
      if (i >= 0 && row[i] !== other[j]) {
        different = true;
        changes.push([id, "changed", key, row[i], other[j]]);
      }
    }
    if (different) changed++;
  }
  for (const [id] of b)
    if (!a.has(id)) {
      rightOnly++;
      changes.push([id, "right only", "", "", ""]);
    }
  return {
    merged: { keys, rows },
    diff: {
      keys: ["Key", "Status", "Field", "Before", "After"],
      rows: changes,
    },
    matched,
    leftOnly,
    rightOnly,
    changed,
  };
}
