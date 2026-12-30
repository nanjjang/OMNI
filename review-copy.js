import { recordKey } from "./review-page-data.js";
import { tr } from "./locale.js";

function stale() {
  throw Error(
    tr(
      "The selected cells changed. Compare the current table again.",
      "선택한 셀이 달라졌어요. 현재 표에서 다시 비교하세요.",
    ),
  );
}

// Every accepted edit is anchored to the source ID, field and current value.
// Reuse unchanged rows. Source tables are immutable throughout a review.
export function reviewedCopy(review, edits) {
  const {
    ids,
    plan: { table },
  } = review;
  const keys = table.keys,
    rows = table.rows.slice();
  const idColumns = ids.map((k) => keys.indexOf(k));
  const seen = new Set();
  if (!edits.length || idColumns.includes(-1)) stale();
  for (const { row, column, key, name, before, value } of edits) {
    const src = table.rows[row];
    if (
      !src ||
      keys[column] !== name ||
      idColumns.includes(column) ||
      src[column] !== before ||
      typeof value !== "string" ||
      src[column] === value ||
      recordKey(idColumns.map((i) => src[i])) !== key
    )
      stale();
    const index = row * keys.length + column;
    if (seen.has(index)) stale();
    seen.add(index);
    if (rows[row] === src) rows[row] = src.slice();
    rows[row][column] = value;
  }
  let total = 0;
  for (const row of rows)
    for (const value of row) {
      total += value.length;
      if (total > 32000000)
        throw Error(
          tr(
            "The copy exceeds 32 million characters. Select fewer edits.",
            "사본이 3,200만 자를 넘어요. 선택한 수정을 줄이세요.",
          ),
        );
    }
  return {
    table: { keys, rows },
    original: table,
    ids,
    edits: edits.slice().sort((a, b) => a.row - b.row || a.column - b.column),
  };
}
