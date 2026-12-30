// Revisit each physical address before writing. Keep reviewed copies separate
// from blank filling, which is never allowed to replace an existing value.
import {
  inspectPackage,
  tags,
  xml,
  serialize,
  element,
  refuse,
} from "./workbook-parts.js";
import { physicalRows, guard, fillCell, copyMembers } from "./workbook-copy.js";
import { openBook, address } from "./xlsx.js";
import { read } from "./engine.js";

function mismatch() {
  refuse(
    "The workbook and the reviewed table do not match. Save the table as a new workbook.",
    "통합 문서와 검토한 표가 일치하지 않아요. 표를 새 엑셀 파일로 저장하세요.",
  );
}
function keep(at) {
  refuse(
    "Keep " +
      at +
      " in its original format. Save the table as a new workbook for this change.",
    at +
      " 셀은 원본 서식을 유지하기 어려워요. 이 수정은 표를 새 엑셀 파일로 저장하세요.",
  );
}
function formats(files) {
  const styles = files["xl/styles.xml"];
  if (!styles) return (i) => i === 0;
  const doc = xml(styles),
    xfs = tags(doc, "cellXfs")[0];
  const allowed = new Set(["0", "1", "3"]);
  for (const f of tags(doc, "numFmt")) {
    const n = f.getAttribute("numFmtId");
    if (["0", "#,##0", "General"].includes(f.getAttribute("formatCode")))
      allowed.add(n);
    else allowed.delete(n);
  }
  const masks = xfs
    ? tags(xfs, "xf").map((x) => allowed.has(x.getAttribute("numFmtId") || "0"))
    : [];
  return (i) => masks[i] === true;
}
const integer = /^(?:0|-?[1-9]\d{0,14})$/;
function replace(entry, edit, strings, simple) {
  const { column, before, value } = edit;
  const at = address(column) + entry.n;
  const cell = entry.cells.get(column);
  if (/^(1|true)$/.test(entry.row.getAttribute("hidden"))) keep(at);
  if (cell) {
    const kind = cell.getAttribute("t") || "n";
    if (
      cell.hasAttribute("cm") ||
      cell.hasAttribute("vm") ||
      [...cell.children].some((c) => !["is", "v"].includes(c.localName))
    )
      keep(at);
    if (kind === "n" && cell.textContent !== "") {
      const style = Number(cell.getAttribute("s") || 0);
      // Never infer a date, round a long identifier, or change the type of
      // a quantity. Only exact integers in simple number formats qualify.
      if (
        !simple(style) ||
        !integer.test(before) ||
        !integer.test(value) ||
        cell.textContent !== before
      )
        keep(at);
      const v = element(cell, "v");
      v.textContent = value;
      cell.replaceChildren(v);
      return at;
    }
    if (!["inlineStr", "s", "str", "n"].includes(kind)) keep(at);
    const source = kind === "s" ? strings[Number(cell.textContent)] : cell;
    if (!source || tags(source, "r").length || tags(source, "rPh").length)
      keep(at);
    cell.replaceChildren();
  } else if (before !== "") mismatch();
  // Write literal text, including leading zeros or a leading equals sign.
  // Do not mutate a shared string referenced by a second cell.
  fillCell(entry, column, at, value);
  return at;
}

export function* reviewWorkbook(book, copy) {
  if (!book || book.table !== copy.original || !copy.edits.length) mismatch();
  const pkg = yield* inspectPackage(book);
  const doc = xml(pkg.files[book.path]);
  const fields = new Set(copy.edits.map((c) => c.column));
  for (const target of fields) guard(doc, target, pkg.formulas);
  const strings = pkg.files["xl/sharedStrings.xml"];
  const shared = strings ? tags(xml(strings), "si") : [];
  const simple = formats(pkg.files);
  const physical = physicalRows(doc, book.table.keys.length);
  const first = physical.next().value;
  if (!first || [...fields].some((i) => !first.cells.has(i))) mismatch();
  const positions = [];
  let i = 0;
  for (const [row, data] of book.table.rows.entries()) {
    const entry = physical.next().value;
    if (!entry) mismatch();
    while (i < copy.edits.length && copy.edits[i].row === row) {
      const edit = copy.edits[i++];
      if (
        data[edit.column] !== edit.before ||
        copy.table.rows[row][edit.column] !== edit.value
      )
        mismatch();
      positions.push(replace(entry, edit, shared, simple));
    }
    if ((row & 255) === 255) yield row + 1;
  }
  if (!physical.next().done || i !== copy.edits.length) mismatch();
  const blob = yield* copyMembers(pkg, { [book.path]: serialize(doc) });
  return { blob, positions };
}

// A serialized worksheet must survive the real import path, including
// leading-zero formats, sparse rows and text that looks like a formula.
export async function recheckWorkbook(blob, book, copy) {
  const saved = await openBook(blob);
  const data = saved.select(book.sheet);
  const actual = read(data.csv);
  const { keys, rows } = copy.table;
  if (
    data.original.path !== book.path ||
    actual.keys.length !== keys.length ||
    keys.some((k, i) => actual.keys[i] !== k) ||
    actual.rows.length !== rows.length ||
    rows.some((r, i) => r.some((v, j) => v !== actual.rows[i][j]))
  )
    mismatch();
  return {
    ...data.original,
    filename: book.filename.replace(/\.xlsx$/i, "") + "-reviewed.xlsx",
  };
}
