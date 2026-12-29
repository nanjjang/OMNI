import { blocks } from "./steps.js";

// Find the projected values, never the serialized CSV delimiters or the
// private source fields omitted by the rule. If a late record fails, return
// no hits so the caller can display the real conversion error.
export function* findValues(table, columns, query) {
  const needle = query.normalize("NFC").toLowerCase();
  const width = columns.length;
  let cells,
    used = 0;
  for (const { offset, rows, total } of blocks(table, columns)) {
    // blocks validates the projected cell budget before allocation.
    cells ??= new Uint32Array(total * width);
    for (const [i, row] of rows.entries()) {
      for (let j = 0; j < width; j++) {
        if (row[j].normalize("NFC").toLowerCase().includes(needle))
          cells[used++] = (offset + i) * width + j;
      }
    }
    yield offset + rows.length;
  }
  return cells.subarray(0, used);
}
