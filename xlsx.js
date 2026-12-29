import { archive } from "./archive.js";
import { blocks, finish } from "./steps.js";
import { unzipSync, strToU8, strFromU8 } from "fflate";
import Papa from "papaparse";
import { styleSheet, columnWidths } from "./sheet-style.js";
export const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
export const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const bad = (m) => {
  throw Error(m);
};
const escapeXML = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r/g, "&#13;");
export function address(n) {
  let name = "";
  for (n++; n; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}
function parts() {
  const relation = (kind, target) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    "/" +
    kind +
    '" Target="' +
    target +
    '"/></Relationships>';
  return {
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(relation("officeDocument", "xl/workbook.xml")),
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="' +
        ns +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="OMNI" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      relation("worksheet", "worksheets/sheet1.xml").replace(
        "</Relationships>",
        '<Relationship Id="rId2" Type="' +
          rel +
          '/styles" Target="styles.xml"/></Relationships>',
      ),
    ),
    "xl/styles.xml": strToU8(styleSheet),
  };
}
// Inline strings preserve identifiers and keep formula-like values inert.
export function cellText(s, position) {
  if (
    s.length > 32767 ||
    /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/.test(s) ||
    s.isWellFormed?.() === false
  )
    bad("Excel cannot store cell " + position + " as text.");
  return escapeXML(s);
}
export function rowXML(row, i, plain = false) {
  return (
    '<row r="' +
    (i + 1) +
    (i === 0 ? '" ht="28" customHeight="1">' : '">') +
    row
      .map((s, j) => {
        const position = address(j) + (i + 1);
        const style = plain ? "" : ' s="' + (i === 0 ? 1 : i % 2 ? 2 : 3) + '"';
        const text =
          '<t xml:space="preserve">' + cellText(s, position) + "</t>";
        const content =
          plain && i === 0
            ? '<r><rPr><b/><color rgb="FF40399D"/></rPr>' + text + "</r>"
            : text;
        return (
          '<c r="' +
          position +
          '"' +
          style +
          ' t="inlineStr"><is>' +
          content +
          "</is></c>"
        );
      })
      .join("") +
    "</row>"
  );
}
export function* writeWorksheet(sheet, table, spec, plain = false) {
  const total = table.rows.length;
  for (const { keys, rows, offset } of blocks(table, spec)) {
    if (keys.length > 16384 || total >= 1048576)
      bad("Excel sheet limit exceeded.");
    if (offset === 0)
      sheet.push(
        strToU8(
          '<worksheet xmlns="' +
            ns +
            '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultColWidth="20" defaultRowHeight="21"/>' +
            columnWidths(keys, rows) +
            "<sheetData>" +
            rowXML(keys, 0, plain),
        ),
      );
    const xml = rows
      .map((row, i) => rowXML(row, offset + i + 1, plain))
      .join("");
    sheet.push(strToU8(xml));
    if (offset + rows.length === total)
      sheet.push(
        strToU8(
          '</sheetData><autoFilter ref="A1:' +
            address(keys.length - 1) +
            (total + 1) +
            '"/></worksheet>',
        ),
        true,
      );
    yield offset + rows.length;
  }
}
export function* workbookSteps(table, spec, asBlob = false) {
  const zip = archive();
  for (const [path, bytes] of Object.entries(parts()))
    zip.entry(path).push(bytes, true);
  yield* writeWorksheet(zip.entry("xl/worksheets/sheet1.xml"), table, spec);
  return zip.finish(asBlob);
}
export function workbook(table) {
  return finish(workbookSteps(table));
}
export async function openBook(file) {
  if (file.size > 16000000) bad("Use a workbook under 16 MB.");
  let size = 0;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entries = unzipSync(bytes, {
    filter(entry) {
      if (
        !/^xl\/(worksheets\/[^/]+\.xml|sharedStrings\.xml|styles\.xml|workbook\.xml|_rels\/workbook\.xml\.rels)$/.test(
          entry.name,
        )
      )
        return false;
      size += entry.originalSize;
      if (size > 32000000) bad("Workbook expands beyond the 32 MB limit.");
      return true;
    },
  });
  function xml(name) {
    if (!entries[name]) bad("Missing workbook part: " + name);
    const s = strFromU8(entries[name]);
    if (/<!DOCTYPE/i.test(s)) bad("Unsupported XML declaration.");
    const doc = new DOMParser().parseFromString(s, "application/xml");
    if (doc.querySelector("parsererror")) bad("Invalid XML in " + name);
    return doc;
  }
  const tags = (node, tag) => Array.from(node.getElementsByTagNameNS("*", tag));
  const relations = tags(xml("xl/_rels/workbook.xml.rels"), "Relationship");
  const allSheets = tags(xml("xl/workbook.xml"), "sheet");
  const sheets = allSheets
    .filter(
      (s) => !s.hasAttribute("state") || s.getAttribute("state") === "visible",
    )
    .map((s) => {
      const id = s.getAttributeNS(rel, "id");
      const ref = relations.find((r) => r.getAttribute("Id") === id);
      if (
        !ref?.getAttribute("Type")?.endsWith("/worksheet") ||
        ref.getAttribute("TargetMode") === "External"
      )
        return null;
      const path = ref.getAttribute("Target");
      return {
        name: s.getAttribute("name"),
        path: path?.startsWith("/") ? path.slice(1) : "xl/" + path,
      };
    })
    .filter(Boolean);
  if (!sheets.length) bad("No visible worksheet.");
  return { names: sheets.map((s) => s.name), select };
  function select(name, { review = false } = {}) {
    const sheet =
      name == null || name === ""
        ? sheets[0]
        : sheets.find((s) => s.name === name);
    if (!sheet) bad("Visible worksheet not found: " + name);
    const doc = xml(sheet.path);
    if (review) {
      const hidden = (node) =>
        ["true", "1"].includes(node.getAttribute("hidden"));
      if (
        allSheets.length !== 1 ||
        tags(doc, "mergeCell").length ||
        tags(doc, "row").some(hidden) ||
        tags(doc, "col").some(hidden)
      )
        bad("Use one sheet without merged cells or hidden data.");
    }
    const style = entries["xl/styles.xml"] ? xml("xl/styles.xml") : null;
    const formats = new Map();
    let padded = 0;
    if (style)
      for (const f of tags(style, "numFmt")) {
        const mask = f.getAttribute("formatCode");
        if (/^0{2,64}$/.test(mask))
          formats.set(f.getAttribute("numFmtId"), mask.length);
      }
    const xfs = style && tags(style, "cellXfs")[0];
    const masks = xfs
      ? tags(xfs, "xf").map((el) => formats.get(el.getAttribute("numFmtId")))
      : [];
    const text = (node) =>
      tags(node, "t")
        .filter((t) => t.parentNode.localName !== "rPh")
        .map((n) => n.textContent)
        .join("");
    const strings = entries["xl/sharedStrings.xml"]
      ? tags(xml("xl/sharedStrings.xml"), "si").map(text)
      : [];
    let width = 0;
    const rows = tags(doc, "row")
      .map((row) => {
        const line = [];
        for (const c of tags(row, "c")) {
          const letters = c.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
          const i = letters
            ? [...letters].reduce((n, x) => 26 * n + x.charCodeAt(0) - 64, 0) -
              1
            : line.length;
          if (i >= 16384) bad("Invalid column.");
          const type = c.getAttribute("t"),
            v = tags(c, "v")[0]?.textContent;
          if (tags(c, "f").length)
            bad("Formula detected. Paste values only to avoid stale results.");
          if (type === "e") bad("Worksheet contains an error cell.");
          if (review && v && !["inlineStr", "s", "str"].includes(type))
            bad(
              "Expected text at " + (c.getAttribute("r") || address(i)) + ".",
            );
          if (type === "s" && !/^[0-9]+$/.test(v ?? ""))
            bad("Invalid string index");
          if (i in line) bad("Duplicate cell address.");
          line[i] =
            type === "inlineStr"
              ? text(c)
              : type === "s"
                ? (strings[Number(v)] ?? bad("Invalid string index"))
                : (v ?? "");
          const pad = masks[Number(c.getAttribute("s") ?? 0)];
          if (
            pad &&
            (!type || type === "n") &&
            /^[0-9]+$/.test(line[i]) &&
            line[i].length < pad
          ) {
            line[i] = line[i].padStart(pad, "0");
            padded++;
          }
        }
        width = Math.max(width, line.length);
        return line;
      })
      .filter((line) => line.length);
    if (width * rows.length > 500000)
      bad("Use a smaller worksheet (500,000 cells max).");
    const cells = rows.map((r) =>
      Array.from({ length: width }, (_, i) => r[i] ?? ""),
    );
    if (review) return cells;
    return {
      name: sheet.name,
      padded,
      original: {
        bytes,
        filename: file.name,
        path: sheet.path,
        sheet: sheet.name,
        sheets: allSheets.map((s) => s.getAttribute("name")),
        visible: sheets.map((s) => s.name),
        hidden: allSheets.length - sheets.length,
      },
      count: sheets.length,
      csv: Papa.unparse(cells, { quotes: true, newline: "\n" }),
    };
  }
}
export async function importBook(file, name) {
  const book = await openBook(file);
  return book.select(name);
}
