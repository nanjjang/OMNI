import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import Papa from "papaparse";
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel =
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
function address(n) {
  let name = "";
  for (n++; n; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}
// Inline string cells preserve identifiers and prevent formulas from executing.
export function workbook({ keys, rows }) {
  if (keys.length > 16384 || rows.length >= 1048576)
    bad("Excel sheet limit exceeded.");
  const data = [keys, ...rows]
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map((s, j) => {
            if (s.length > 32767 || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s))
              bad(
                "Excel cannot store cell " + address(j) + (i + 1) + " as text.",
              );
            return (
              '<c r="' +
              address(j) +
              (i + 1) +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              escapeXML(s) +
              "</t></is></c>"
            );
          })
          .join("") +
        "</row>",
    )
    .join("");
  const relation = (kind, target) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    "/" +
    kind +
    '" Target="' +
    target +
    '"/></Relationships>';
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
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
      relation("worksheet", "worksheets/sheet1.xml"),
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet xmlns="' +
        ns +
        '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultColWidth="24" defaultRowHeight="18"/><sheetData>' +
        data +
        '</sheetData><autoFilter ref="A1:' +
        address(keys.length - 1) +
        (rows.length + 1) +
        '"/></worksheet>',
    ),
  });
}
export async function importBook(file) {
  if (file.size > 16000000) bad("Use a workbook under 16 MB.");
  let size = 0;
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter(entry) {
      if (
        !/^xl\/(worksheets\/[^/]+\.xml|sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels)$/.test(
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
  const sheets = tags(xml("xl/workbook.xml"), "sheet");
  const sheet = sheets.find(
    (s) => !s.hasAttribute("state") || s.getAttribute("state") === "visible",
  );
  if (!sheet) bad("No visible worksheet.");
  const id = sheet.getAttributeNS(rel, "id");
  const target = tags(xml("xl/_rels/workbook.xml.rels"), "Relationship")
    .find((r) => r.getAttribute("Id") === id)
    ?.getAttribute("Target");
  if (!target) bad("Worksheet relationship not found.");
  const doc = xml(target.startsWith("/") ? target.slice(1) : "xl/" + target);
  const text = (node) =>
    tags(node, "t")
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
          ? [...letters].reduce((n, x) => 26 * n + x.charCodeAt(0) - 64, 0) - 1
          : line.length;
        if (i >= 16384) bad("Invalid column.");
        const type = c.getAttribute("t"),
          v = tags(c, "v")[0]?.textContent;
        if (tags(c, "f").length)
          bad("Formula detected. Paste values only to avoid stale results.");
        if (type === "e") bad("Worksheet contains an error cell.");
        line[i] =
          type === "inlineStr"
            ? text(c)
            : type === "s"
              ? (strings[Number(v)] ?? bad("Invalid string index"))
              : (v ?? "");
      }
      width = Math.max(width, line.length);
      return line;
    })
    .filter((line) => line.length);
  if (width * rows.length > 500000)
    bad("Use a smaller worksheet (500,000 cells max).");
  return {
    name: sheet.getAttribute("name"),
    count: sheets.length,
    csv: Papa.unparse(
      rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")),
    ),
  };
}
