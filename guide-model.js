import { tr } from "./locale.js";
import { blocks } from "./steps.js";
const problem = (en, ko) => {
  throw Error(tr(en, ko));
};

export function* guideRows(table, columns) {
  if (!table?.rows.length || table.rows.length > 25000)
    problem(
      "Choose a table with 1–25,000 records.",
      "1~25,000행인 표를 선택하세요.",
    );
  let keys;
  const rows = [];
  for (const block of blocks(table, columns)) {
    keys = block.keys;
    rows.push(...block.rows);
    yield rows.length;
  }
  return { keys, rows };
}
export const distinct = (table, field, limit) => {
  const set = new Set();
  for (const row of table.rows) {
    set.add(row[field]);
    if (set.size > limit) return null;
  }
  return [...set];
};

// Scope first, then project. A publisher can use an internal status to
// select public rows while excluding the status column from the document.
export function publishedTable(table, settings) {
  const {
    title,
    summary,
    language,
    selected,
    heading,
    group,
    lead,
    scope,
    tone,
    layout,
  } = settings;
  if (!selected.length || selected.length > 24)
    problem("Select 1–24 fields to include.", "포함할 열을 1~24개 고르세요.");
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < table.keys.length;
  if (
    !selected.every(valid) ||
    new Set(selected).size !== selected.length ||
    !selected.includes(heading) ||
    ![lead, group].every((i) => i === -1 || selected.includes(i)) ||
    (scope && (!valid(scope.field) || typeof scope.value !== "string"))
  )
    problem("Check your selected fields.", "선택한 열을 확인하세요.");
  const rows = [];
  const fields = selected.map((i) => table.keys[i]);
  let size = fields.join("").length;
  const groups = new Set();
  for (const row of table.rows) {
    if (scope && row[scope.field] !== scope.value) continue;
    if (group !== -1 && groups.add(row[group]).size > 200)
      problem(
        "Choose up to 200 categories or turn off the category filter.",
        "분류가 200개를 넘어요. 다른 열을 고르거나 분류를 끄세요.",
      );
    const parts = selected.map((i) => row[i]);
    for (const part of parts) {
      if (part.length > 32767)
        problem(
          "One field is over 32,767 characters. Shorten it or omit this field.",
          "32,767자보다 긴 값이 있어요. 값을 줄이거나 이 열을 빼세요.",
        );
      size += part.length;
    }
    if (size > 6000000)
      problem(
        "Choose fewer records or fields to stay under six million characters.",
        "행이나 열을 줄여 600만 자 이내로 맞추세요.",
      );
    rows.push(parts);
  }
  if (!rows.length)
    problem("No records meet this rule.", "조건에 맞는 행이 없어요.");
  return {
    title: title.trim(),
    summary: summary.trim(),
    language,
    tone,
    layout,
    heading: selected.indexOf(heading),
    lead: selected.indexOf(lead),
    group: selected.indexOf(group),
    keys: fields,
    rows,
  };
}
