// A portable change set contains only explicit decisions. No executable
// operations, file paths or row-number addressing. Never update in place.
import { buildIndex } from "./compare.js";
import { finish } from "./steps.js";

const format = "omni-changes/1";
const problem = (message, ko, index) => {
  const label = index == null ? "" : "Change " + (index + 1) + " · ";
  const error = Error(label + message);
  error.ko = (index == null ? "" : index + 1 + "번째 변경 · ") + ko;
  throw error;
};
function invalid(index) {
  problem(
    "Invalid OMNI change set.",
    "올바른 OMNI 변경 파일이 아닙니다.",
    index,
  );
}
function fields(value, names) {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === names.length &&
    names.every((k) => Object.hasOwn(value, k))
  );
}
const string = (x) =>
  typeof x === "string" && !x.includes("\0") && x.isWellFormed?.() !== false;
const row = (value, n) =>
  Array.isArray(value) && value.length === n && value.every(string);
export const isChangeFile = (name) =>
  /\.omni\.changes(?: \(\d+\))?\.json$/i.test(name);
export function exportDecisions(report, selected) {
  if (!selected.size) invalid();
  const { keyNames, left, locations, diff, aligned } = report;
  const positions = keyNames.map((k) => left.keys.indexOf(k));
  const changes = [];
  let removed = 0,
    added = 0,
    units = 0;
  for (let n = 0; n < locations.length; n++) {
    if (!selected.has(n)) continue;
    const { i, j, pos } = locations[n];
    let change;
    if (i < 0) {
      change = { op: "add", row: aligned(j) };
      added++;
    } else if (j < 0) {
      change = { op: "remove", row: left.rows[i] };
      removed++;
    } else {
      change = {
        op: "set",
        key: positions.map((p) => left.rows[i][p]),
        field: left.keys[pos],
        before: left.rows[i][pos],
        after: diff.rows[n][4],
      };
    }
    units += JSON.stringify(change).length;
    if (units > 16000000)
      problem(
        "Split the selection into smaller change files.",
        "선택 항목을 나누어 저장하세요.",
      );
    changes.push(change);
  }
  if (removed === left.rows.length && !added)
    problem("Keep at least one record.", "한 개 이상의 행을 남겨주세요.");
  return encodeChanges(left.keys, keyNames, changes);
}

function encodeChanges(columns, keys, changes) {
  const text = JSON.stringify({ format, columns, keys, changes }, null, 2);
  if (new TextEncoder().encode(text).length > 16000000)
    problem(
      "Split the selection into smaller change files.",
      "선택 항목을 나누어 저장하세요.",
    );
  return text;
}

// Reuse the portable decision format for a reviewed subset. No unchanged
// row values go into this file, but replay does require all column names.
export function exportCellChanges({ table, ids, edits }) {
  const keyPositions = ids.map((k) => table.keys.indexOf(k));
  const changes = [];
  let units = 0;
  for (const { row, column, before, value } of edits) {
    const change = {
      op: "set",
      key: keyPositions.map((p) => table.rows[row][p]),
      field: table.keys[column],
      before,
      after: value,
    };
    units += JSON.stringify(change).length;
    if (units > 16000000)
      problem(
        "Split the selection into smaller change files.",
        "선택 항목을 나누어 저장하세요.",
      );
    changes.push(change);
  }
  return encodeChanges(table.keys, ids, changes);
}
export function applyDecisions(source, text) {
  return finish(applySteps(source, text));
}
export function* applySteps(source, text) {
  let patch;
  if (
    typeof text !== "string" ||
    text.length > 16000000 ||
    new TextEncoder().encode(text).length > 16000000
  )
    invalid();
  try {
    patch = JSON.parse(text);
  } catch {
    invalid();
  }
  if (
    !fields(patch, ["format", "columns", "keys", "changes"]) ||
    patch.format !== format
  )
    invalid();
  const { columns, keys, changes } = patch;
  if (
    !Array.isArray(columns) ||
    !columns.every(string) ||
    new Set(columns).size !== columns.length ||
    !Array.isArray(keys) ||
    !keys.length ||
    keys.length > 2 ||
    new Set(keys).size !== keys.length ||
    !keys.every((k) => columns.includes(k)) ||
    !Array.isArray(changes) ||
    !changes.length
  )
    invalid();
  const positions = new Map(source.keys.map((k, i) => [k, i]));
  if (
    columns.length !== positions.size ||
    !columns.every((k) => positions.has(k))
  )
    problem(
      "Column names differ. Use the original set of fields.",
      "열 이름이 다릅니다. 원본과 같은 열을 사용하세요.",
    );
  const order = columns.map((k) => positions.get(k));
  const keyIndices = keys.map((k) => columns.indexOf(k));
  const index = yield* buildIndex(source, keys, 0, "left");
  // Work on an isolated copy. A single stale value or overlapping edit
  // rejects the entire operation, including otherwise valid earlier rows.
  const rows = source.rows.slice();
  const used = new Map();
  const additions = [];
  let edited = 0,
    removed = 0;
  for (const [n, change] of changes.entries()) {
    const op = change?.op;
    let tuple;
    if (op === "set") {
      if (
        !fields(change, ["op", "key", "field", "before", "after"]) ||
        !row(change.key, keys.length) ||
        !positions.has(change.field) ||
        keys.includes(change.field) ||
        !string(change.before) ||
        !string(change.after) ||
        change.before === change.after
      )
        invalid(n);
      tuple = change.key;
    } else {
      if (
        !["add", "remove"].includes(op) ||
        !fields(change, ["op", "row"]) ||
        !row(change.row, columns.length)
      )
        invalid(n);
      tuple = keyIndices.map((p) => change.row[p]);
    }
    if (tuple.some((k) => !k.trim())) invalid(n);
    const id = tuple.length === 1 ? tuple[0] : JSON.stringify(tuple);
    const i = index.get(id);
    if (
      used.has(id) &&
      (op !== "set" || !used.get(id) || used.get(id).has(change.field))
    )
      problem(
        "Overlapping decisions for the same key.",
        "같은 기준 값에 중복된 변경이 있습니다.",
        n,
      );
    if (op === "add") {
      if (i !== undefined)
        problem(
          "A new key already exists.",
          "추가할 기준 값이 이미 있습니다.",
          n,
        );
      const record = [];
      order.forEach((p, col) => (record[p] = change.row[col]));
      additions.push(record);
      used.set(id, null);
    } else {
      if (i === undefined)
        problem("Target record is missing.", "대상 행을 찾을 수 없습니다.", n);
      if (op === "remove") {
        if (!order.every((p, col) => change.row[col] === source.rows[i][p]))
          problem(
            "Record to remove has changed at source row " + (i + 1) + ".",
            "삭제할 원본 " + (i + 1) + "행의 내용이 달라졌습니다.",
            n,
          );
        rows[i] = null;
        removed++;
        used.set(id, null);
      } else {
        const p = positions.get(change.field);
        if (source.rows[i][p] !== change.before)
          problem(
            "Previous value differs at source row " +
              (i + 1) +
              ", column " +
              (p + 1) +
              ".",
            "원본 " + (i + 1) + "행 " + (p + 1) + "열의 이전 값이 다릅니다.",
            n,
          );
        if (!used.has(id)) {
          used.set(id, new Set());
          rows[i] = rows[i].slice();
        }
        used.get(id).add(change.field);
        rows[i][p] = change.after;
        edited++;
      }
    }
    if ((n & 1023) === 1023) yield source.rows.length;
  }
  const count = rows.length - removed + additions.length;
  if (count === 0 || count * source.keys.length > 2000000)
    problem(
      "Keep one or more rows and at most two million cells.",
      "한 개 이상의 행을 남기고 200만 셀 이내로 줄여주세요.",
    );
  const result = rows.filter(Boolean).concat(additions);
  let size = 0;
  for (const record of result)
    for (const cell of record) {
      size += cell.length;
      if (size > 32000000)
        problem(
          "Result exceeds 32 million characters.",
          "결과가 3,200만 자를 넘습니다.",
        );
    }
  return {
    keys,
    table: { keys: source.keys, rows: result },
    summary: { edited, added: additions.length, removed, rows: count },
  };
}
