// A review is a projection of an existing set of notes. Rows omitted from
// the sheet are never deletions. IDs identify records and cannot be edited.
import { recordKey } from "./review-page-data.js";
import { buildIndex } from "./compare.js";
import { finish } from "./steps.js";
import { tr } from "./locale.js";
import { replaceCells } from "./intake.js";

function fail(en, ko) {
  throw Error(tr(en, ko));
}
const names = () => ({
  notes: tr("Notes", "원문"),
  sheet: tr("Returned sheet", "수정본"),
  base: tr("Original sheet", "보낸 파일"),
});
function index(table, keys, side) {
  if (
    !keys.length ||
    new Set(keys).size !== keys.length ||
    keys.some((k) => !table.keys.includes(k))
  )
    fail(
      "Select matching ID fields in every file.",
      "모든 파일에 있는 기준 열을 선택하세요.",
    );
  try {
    return finish(buildIndex(table, keys, 0, side));
  } catch (e) {
    if (!e.reason) throw e;
    const from = names()[side] + " · " + e.key;
    if (e.reason === "Missing")
      fail(
        from + " is empty in record " + e.first + ".",
        from + " 값이 " + e.first + "번째 기록에 없어요.",
      );
    fail(
      from +
        " repeats in records " +
        e.first +
        " and " +
        e.second +
        ". Pick another ID or add a second field.",
      from +
        " 값이 " +
        e.first +
        "번째와 " +
        e.second +
        "번째 기록에 겹쳐요. 기준 열을 바꾸거나 하나 더 추가하세요.",
    );
  }
}

export function checkReviewKeys(table, ids) {
  index(table, ids, "notes");
}

export function reviewSheet(table, ids, fields) {
  index(table, ids, "notes");
  const keys = [...ids, ...fields];
  if (
    !fields.length ||
    new Set(keys).size !== keys.length ||
    fields.some((k) => !table.keys.includes(k))
  )
    fail(
      "Include at least one field to edit.",
      "수정할 열을 하나 이상 선택하세요.",
    );
  if ((table.rows.length + 1) * keys.length > 500000)
    fail(
      "Choose fewer fields to fit the workbook reader limit of 500,000 cells.",
      "엑셀 읽기 한도인 50만 칸에 맞게 열을 줄이세요.",
    );
  const cols = keys.map((k) => table.keys.indexOf(k));
  return { keys, rows: table.rows.map((r) => cols.map((c) => r[c])) };
}

export function reviewChanges(plan, sheet, ids, base = null) {
  if (!plan?.lines)
    fail(
      "Use labelled notes or repeated messages.",
      "항목별 메모나 반복 메시지를 사용하세요.",
    );
  const { table } = plan;
  const source = index(table, ids, "notes");
  const incoming = index(sheet, ids, "sheet");
  const original = base ? index(base, ids, "base") : null;
  const fields = sheet.keys.filter((k) => !ids.includes(k));
  if (!fields.length)
    fail(
      "The returned sheet needs a field to compare.",
      "수정본에 비교할 항목이 필요해요.",
    );
  const pairs = fields.map((name) => {
    const column = table.keys.indexOf(name),
      other = sheet.keys.indexOf(name),
      prior = base?.keys.indexOf(name);
    if (column < 0)
      fail(
        "The notes have no field named “" +
          name +
          "”. Keep the original headers.",
        "원문에 ‘" + name + "’ 열이 없어요. 기존 열 이름을 유지하세요.",
      );
    if (base && prior < 0)
      fail(
        "The original sheet lacks “" + name + "”.",
        "보낸 파일에 ‘" + name + "’ 열이 없어요.",
      );
    return { name, column, other, prior };
  });
  let conflicts = 0,
    kept = 0,
    same = 0,
    blocked = 0;
  const items = [],
    retained = [];
  for (const [key, j] of incoming) {
    const row = source.get(key);
    const was = original?.get(key);
    if (row == null)
      fail(
        "No matching note for “" +
          key +
          "” in record " +
          (j + 1) +
          ". Check the ID and leading zeros.",
        "수정본의 " +
          (j + 1) +
          "번째 값 ‘" +
          key +
          "’에 맞는 메모가 없어요. 기준 열과 앞자리 0을 확인하세요.",
      );
    if (base && was == null)
      fail(
        "The original sheet has no record for “" + key + "”.",
        "보낸 파일에서 ‘" + key + "’ 기록을 찾을 수 없어요.",
      );
    for (const { name, column, other, prior } of pairs) {
      const before = table.rows[row][column],
        value = sheet.rows[j][other],
        previous = base?.rows[was][prior];
      if (value === before) {
        same++;
        continue;
      }
      // Only our copy moved. A returned unchanged cell must not revert it.
      if (base && value === previous) {
        retained.push({
          key,
          row,
          column,
          name,
          line: plan.lines[row][column] + 1,
          before,
          value,
          previous,
        });
        kept++;
        continue;
      }
      const conflict = !!base && previous !== before;
      const invalid = /[\r\n]/.test(value);
      if (invalid) blocked++;
      if (conflict) conflicts++;
      items.push({
        key,
        row,
        column,
        name,
        line: plan.lines[row][column] + 1,
        before,
        value,
        previous,
        conflict,
        invalid,
      });
    }
  }
  items.sort((a, b) => a.line - b.line || a.column - b.column);
  return {
    plan,
    items,
    retained,
    fields,
    ids: [...ids],
    conflicts,
    kept,
    same,
    blocked,
    matched: incoming.size,
    omitted: source.size - incoming.size,
    hasBase: !!base,
  };
}

// A reply is sparse. Filling in the missing columns from the sender's current
// table would turn untouched cells into apparent edits or clears. Map each
// submitted change independently instead, using the same index as Excel.
export function reviewReply(plan, reply, ids, original = null) {
  if (!plan?.lines)
    fail(
      "Use labelled notes or repeated messages.",
      "항목별 메모나 반복 메시지를 사용하세요.",
    );
  const sameIds = (other) =>
    ids.length === other.length && ids.every((id, i) => id === other[i]);
  if (!sameIds(reply.ids))
    fail(
      "Match by " + reply.ids.join(" + ") + " in that order.",
      "답장의 기준 열을 순서대로 고르세요. " + reply.ids.join(" + "),
    );
  if (original && !sameIds(original.ids))
    fail(
      "Choose the page you sent with these IDs.",
      "같은 기준 열로 보냈던 페이지를 고르세요.",
    );
  const source = index(plan.table, ids, "notes");
  const allowed = original ? index(original, ids, "base") : null;
  const fields = new Set();
  const items = [];
  let conflicts = 0,
    same = 0;
  const columns = new Map(plan.table.keys.map((name, i) => [name, i]));
  const permitted = new Map(
    original?.editable.map((k) => [k, original.keys.indexOf(k)]),
  );
  for (const group of reply.rows) {
    const key = recordKey(group.id);
    const row = source.get(key);
    if (row == null)
      fail(
        "No matching note for “" + key + "”. Check the ID and leading zeros.",
        "‘" + key + "’에 맞는 메모가 없어요. 기준 열과 앞자리 0을 확인하세요.",
      );
    const previous = allowed?.get(key);
    for (const { field: name, from, to } of group.changes) {
      const column = columns.get(name);
      if (column == null || ids.includes(name))
        fail(
          "Check the field “" + name + "” against the notes.",
          "원문의 ‘" + name + "’ 열을 확인하세요.",
        );
      if (
        original &&
        (previous == null ||
          !permitted.has(name) ||
          original.rows[previous][permitted.get(name)] !== from)
      )
        fail(
          "This edit doesn't match the records, editable fields or values in the page you sent. Check “" +
            name +
            "” for " +
            key +
            ".",
          "보낸 페이지의 대상, 수정 가능 항목 또는 원래 값과 달라요. " +
            key +
            "의 ‘" +
            name +
            "’ 항목을 확인하세요.",
        );
      fields.add(name);
      const before = plan.table.rows[row][column];
      if (to === before) {
        same++;
        continue;
      }
      const conflict = before !== from;
      if (conflict) conflicts++;
      items.push({
        key,
        row,
        column,
        name,
        line: plan.lines[row][column] + 1,
        before,
        value: to,
        previous: from,
        conflict,
        invalid: false,
      });
    }
  }
  items.sort((a, b) => a.line - b.line || a.column - b.column);
  return {
    plan,
    items,
    retained: [],
    fields: [...fields],
    ids: [...ids],
    conflicts,
    kept: 0,
    same,
    blocked: 0,
    matched: reply.rows.length,
    omitted: source.size - reply.rows.length,
    hasBase: true,
    reply: true,
    checkedPage: !!original,
  };
}

export function applyReview(review, selected) {
  if (!selected.size)
    fail("Select a change to apply.", "반영할 수정을 고르세요.");
  const edits = Array.from(selected, (i) => review.items[i]);
  if (edits.some((item) => !item || item.invalid))
    fail(
      "Check the selection and use single-line values.",
      "선택한 내용을 확인하고 한 줄 값을 사용하세요.",
    );
  return replaceCells(review.plan, edits);
}
