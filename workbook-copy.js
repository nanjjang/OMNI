import { archive } from "./archive.js";
import { blocks } from "./steps.js";
import { ns, address, cellText, writeWorksheet } from "./xlsx.js";
import {
  tags,
  xml,
  serialize,
  element,
  registerSheet,
  refuse,
} from "./workbook-parts.js";

function uncertain() {
  refuse(
    "The source cells cannot be mapped safely. Add a new sheet instead.",
    "원본의 셀 위치를 정확히 확인할 수 없습니다. 새 시트에 결과를 추가하세요.",
  );
}
const column = (letters) =>
  [...letters].reduce((n, ch) => 26 * n + ch.charCodeAt(0) - 64, 0) - 1;
function affects(ref, index) {
  if (!ref) return true;
  return ref
    .trim()
    .split(/\s+/)
    .some((piece) => {
      const m = piece
        .replace(/\$/g, "")
        .match(/^([A-Z]+)\d+(?::([A-Z]+)\d+)?$/);
      return !m || (column(m[1]) <= index && index <= column(m[2] || m[1]));
    });
}
export function guard(doc, target, formulas) {
  if (formulas)
    refuse(
      "Other formulas could become out of date. Keep all source cells intact and add a new sheet.",
      "원본을 변경하면 다른 수식의 결과가 달라질 수 있습니다. 새 시트에 결과를 추가하세요.",
    );
  if (
    tags(doc, "sheetProtection").length ||
    tags(doc, "mergeCell").some((c) =>
      affects(c.getAttribute("ref"), target),
    ) ||
    tags(doc, "dataValidation").some((v) =>
      affects(v.getAttribute("sqref"), target),
    ) ||
    tags(doc, "col").some(
      (c) =>
        /^(1|true)$/.test(c.getAttribute("hidden")) &&
        +c.getAttribute("min") <= target + 1 &&
        +c.getAttribute("max") >= target + 1,
    )
  )
    refuse(
      "This sheet is protected or the column has hidden, merged or validated cells. Add a new sheet.",
      "보호된 시트이거나 대상 열에 숨김, 병합, 유효성 검사 설정이 있습니다. 새 시트를 추가하세요.",
    );
}
export function* physicalRows(doc, width) {
  const data = tags(doc, "sheetData");
  if (data.length !== 1 || data[0].namespaceURI !== ns) uncertain();
  let last = 0;
  for (const row of data[0].children) {
    const n = Number(row.getAttribute("r"));
    if (
      row.localName !== "row" ||
      row.namespaceURI !== ns ||
      !Number.isInteger(n) ||
      n <= last ||
      n > 1048576
    )
      uncertain();
    last = n;
    const cells = new Map();
    let previous = -1;
    for (const cell of row.children) {
      if (cell.localName === "extLst") continue;
      const m = cell.getAttribute("r")?.match(/^([A-Z]{1,3})([1-9]\d*)$/);
      if (
        cell.localName !== "c" ||
        cell.namespaceURI !== ns ||
        !m ||
        String(n) !== m[2]
      )
        uncertain();
      const i = column(m[1]);
      if (i <= previous || i >= width) uncertain();
      previous = i;
      cells.set(i, cell);
    }
    // The reader skips physical rows that have no cell records at all.
    if (cells.size) yield { n, row, cells };
  }
}
export function fillCell({ row, cells }, to, at, value) {
  if (/^(1|true)$/.test(row.getAttribute("hidden")))
    refuse(
      at + " is on a hidden row. Add a new sheet to keep it intact.",
      at + " 셀이 숨긴 행에 있습니다. 새 시트를 추가하세요.",
    );
  let cell = cells.get(to);
  if (cell) {
    if (
      cell.hasAttribute("cm") ||
      cell.hasAttribute("vm") ||
      cell.textContent !== "" ||
      [...cell.children].some((child) => !["v", "is"].includes(child.localName))
    )
      uncertain();
  } else {
    cell = element(row, "c", { r: at });
    const next =
      [...cells].find(([i]) => i > to)?.[1] ??
      tags(row, "extLst").find((n) => n.parentNode === row) ??
      null;
    row.insertBefore(cell, next);
    cells.set(to, cell);
  }
  cellText(value, at);
  cell.setAttribute("t", "inlineStr");
  const inline = element(cell, "is"),
    t = element(cell, "t");
  t.setAttributeNS(
    "http://www.w3.org/XML/1998/namespace",
    "xml:space",
    "preserve",
  );
  t.textContent = value;
  inline.append(t);
  cell.replaceChildren(inline);
}
function* fill({ book, files, formulas }, columns, { from, to }, result) {
  const { table } = book;
  const original = book.base || table;
  if (!columns[from] || original.keys[to] == null) uncertain();
  // Parse a fresh sheet for every proposal. A failed scan can never leak
  // writes from one proposal into the next.
  const doc = xml(files[book.path]);
  guard(doc, to, formulas);
  const physical = physicalRows(doc, original.keys.length);
  if (!physical.next().value?.cells.has(to)) uncertain();
  for (const { offset, rows } of blocks(table, columns)) {
    for (const [i, projected] of rows.entries()) {
      const entry = physical.next().value;
      if (!entry) uncertain();
      const value = projected[from];
      const old = table.rows[offset + i][to];
      const at = address(to) + entry.n;
      if (old !== "") {
        if (old !== value)
          refuse(
            at +
              " already contains a different value. Check the rule or add a new sheet.",
            at +
              " 셀에 다른 값이 있습니다. 규칙을 확인하거나 새 시트를 추가하세요.",
          );
        result.kept++;
        continue;
      }
      if (!value.trim())
        refuse(
          "The result for " +
            at +
            " is blank. Choose a column with a result for every blank.",
          at +
            " 셀에 채울 결과가 없습니다. 모든 빈칸에 값이 있는 열을 선택하세요.",
        );
      fillCell(entry, to, at, value);
      result.count++;
      // One compact line per change. The control displays a page at a time.
      result.lines.push([
        at,
        table.rows[offset + i][to === 0 ? 1 : 0] ?? "",
        value,
      ]);
    }
    yield offset + rows.length;
  }
  if (!physical.next().done) uncertain();
  if (!result.count)
    refuse(
      "There are no blank cells to fill. Choose a different column.",
      "이 열에는 채울 빈칸이 없습니다. 다른 열을 선택하세요.",
    );
  return { [book.path]: serialize(doc) };
}

// Build the exact download under review, without touching the imported
// byte array. A new selection discards this Blob before the next scan.
export function* propose(pkg, columns, mode) {
  const zip = archive(),
    { table } = pkg.book;
  const result = { count: 0, kept: 0, lines: [] };
  let changes;
  if (mode.add) {
    const sheet = registerSheet(pkg, mode.name);
    changes = sheet.changes;
    const { keys, rows } = blocks(table, columns).next().value;
    result.keys = keys;
    result.lines = rows.slice(0, 6);
    result.count = table.rows.length;
    yield* writeWorksheet(zip.entry(sheet.path), table, columns, true);
  } else changes = yield* fill(pkg, columns, mode, result);
  result.blob = yield* copyMembers(pkg, changes, zip);
  return result;
}

export function* copyMembers(pkg, changes, zip = archive()) {
  const total = pkg.book.table.rows.length;
  for (const [name, original] of Object.entries(pkg.files)) {
    const data = changes[name] ?? original;
    const member = zip.entry(name, !name.startsWith("xl/media/"));
    for (let start = 0; start < data.length; start += 262144) {
      member.push(data.subarray(start, start + 262144));
      yield total;
    }
    member.push(new Uint8Array(), true);
  }
  return zip.finish(true);
}
