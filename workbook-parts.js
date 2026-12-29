import { unzipSync, strToU8 } from "fflate";
import { ns, rel } from "./xlsx.js";

// A whole workbook is a different export from the values-only spreadsheet.
// Retain the original bytes of every untouched part. Allow ordinary workbooks
// with tables, comments and pictures. Never try to repair unfamiliar packages.
const bookPath = "xl/workbook.xml";
const linkPath = "xl/_rels/workbook.xml.rels";
const typePath = "[Content_Types].xml";
const sheetFolder = "xl/worksheets/";
const kind = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
const ordinaryPart =
  /^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/(?:core|app|custom)\.xml|xl\/(?:_rels\/workbook\.xml\.rels|(?:styles|workbook|sharedStrings|calcChain|comments\d+)\.xml|(?:theme|tables|drawings|worksheets|comments)\/[\w .-]+\.xml|(?:worksheets|drawings|tables)\/_rels\/[\w .-]+\.xml\.rels|media\/[\w .-]+\.(?:png|jpg|jpeg|gif|bmp)))$/i;
export function refuse(en, ko) {
  throw Object.assign(Error(en), { ko });
}
function unsupported() {
  refuse(
    "Use Excel for a values-only file. This workbook contains unsupported parts, protection or external links.",
    "이 파일에 지원하지 않는 구성 요소, 보호 설정 또는 외부 연결이 있습니다. Excel 버튼으로 결과 값만 저장하세요.",
  );
}
export const tags = (node, tag) =>
  Array.from(node.getElementsByTagNameNS("*", tag));
const decoder = new TextDecoder("utf-8", { fatal: true });
export function xml(bytes) {
  if (!bytes) unsupported();
  const text = decoder.decode(bytes);
  if (/<!DOCTYPE/i.test(text)) unsupported();
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (tags(doc, "parsererror").length) unsupported();
  return doc;
}
export function serialize(doc) {
  return strToU8(
    // Firefox can add a CRLF after the declaration. A character reference
    // there would be illegal outside the root element. Escape only its contents.
    '<?xml version="1.0" encoding="UTF-8"?>' +
      new XMLSerializer()
        .serializeToString(doc.documentElement)
        .replace(/\r/g, "&#13;"),
  );
}
export function element(parent, tag, attrs = {}) {
  const child = parent.ownerDocument.createElementNS(
    parent.namespaceURI,
    (parent.prefix ? parent.prefix + ":" : "") + tag,
  );
  for (const [key, value] of Object.entries(attrs))
    child.setAttribute(key, String(value));
  return child;
}
export function* inspectPackage(book) {
  let size = 0;
  const seen = new Set();
  const files = unzipSync(book.bytes, {
    filter({ name, originalSize }) {
      size += originalSize;
      if (size > 48000000 || seen.size >= 4096)
        refuse(
          "The workbook exceeds the copy limit (48 MB expanded, 4,096 entries).",
          "사본 저장은 압축 해제 후 48MB, 항목 4,096개까지 가능합니다.",
        );
      const id = name.toLowerCase();
      if (
        seen.has(id) ||
        name.includes("..") ||
        name.includes("\\") ||
        name.startsWith("/")
      )
        unsupported();
      seen.add(id);
      if (name.endsWith("/") && !originalSize) return false;
      if (!ordinaryPart.test(name)) unsupported();
      return true;
    },
  });
  const types = xml(files[typePath]);
  const overrides = tags(types, "Override");
  const type =
    overrides.find((t) => t.getAttribute("PartName") === "/" + bookPath) ||
    tags(types, "Default").find((t) => t.getAttribute("Extension") === "xml");
  if (type?.getAttribute("ContentType") !== kind + "sheet.main+xml")
    unsupported();
  for (const node of [...overrides, ...tags(types, "Default")])
    if (
      /macro|vba|activex|encrypted|signature|oleobject|externalLink|connection|package\.package/i.test(
        node.getAttribute("ContentType"),
      )
    )
      unsupported();
  const workbook = xml(files[bookPath]);
  if (
    workbook.documentElement.namespaceURI !== ns ||
    tags(workbook, "workbookProtection").some((node) =>
      [...node.attributes].some(
        (attr) =>
          !/^lock(Structure|Windows|Revision)$/.test(attr.name) ||
          !/^(0|false)$/.test(attr.value),
      ),
    ) ||
    tags(workbook, "fileSharing").length ||
    tags(workbook, "externalReferences").length
  )
    unsupported();
  const relationships = xml(files[linkPath]);
  const references = tags(relationships, "Relationship");
  const worksheets = tags(workbook, "sheet");
  const relationIDs = new Map(references.map((r) => [r.getAttribute("Id"), r]));
  const paths = new Set();
  for (const sheet of worksheets) {
    const link = relationIDs.get(sheet.getAttributeNS(rel, "id"));
    const target = link?.getAttribute("Target");
    if (!target || link.getAttribute("Type") !== rel + "/worksheet")
      unsupported();
    const path = target.startsWith("/") ? target.slice(1) : "xl/" + target;
    if (!path.startsWith(sheetFolder) || !files[path] || paths.has(path))
      unsupported();
    paths.add(path);
  }
  if (
    !paths.has(book.path) ||
    relationIDs.size !== references.length ||
    worksheets.length !== book.sheets.length
  )
    unsupported();
  let formulas = false;
  for (const [path, bytes] of Object.entries(files)) {
    if (path.endsWith(".rels")) {
      for (const r of tags(xml(bytes), "Relationship")) {
        const target = r.getAttribute("Target");
        if (
          !target ||
          /[\\:]|^\/\//.test(target) ||
          (r.hasAttribute("TargetMode") &&
            r.getAttribute("TargetMode") !== "Internal")
        )
          unsupported();
      }
    } else if (path.endsWith(".xml")) {
      const text = decoder.decode(bytes);
      if (
        /<!DOCTYPE|<(\w+:)?(?:oleObjects|controls|externalReferences|legacyDrawing|webPublishItems)\b/i.test(
          text,
        )
      )
        unsupported();
      if (/<(\w+:)?(?:f|calculatedColumnFormula|totalsRowFormula)\b/.test(text))
        formulas = true;
    }
    yield 0;
  }
  return { book, files, formulas };
}

export function freeName(book) {
  const names = new Set(book.sheets.map((n) => n.toUpperCase()));
  for (let n = 1; ; n++) {
    const name = n === 1 ? "OMNI" : "OMNI " + n;
    if (!names.has(name)) return name;
  }
}
export function verifyName(book, name) {
  if (
    !name ||
    name.length > 31 ||
    name.trim() !== name ||
    /^'|'$|[?*[\]:/\\\x00-\x1f\ufffe\uffff]/.test(name) ||
    name.toUpperCase() === "HISTORY" ||
    name.isWellFormed?.() === false
  )
    refuse(
      "Use 1–31 characters without brackets, ? * : / or \\. Avoid spaces or apostrophes at the ends and the reserved name History.",
      "시트 이름은 1~31자로 입력하세요. 대괄호와 ? * : / \\ 기호, 처음과 끝의 공백이나 작은따옴표, 예약어 History는 쓸 수 없습니다.",
    );
  if (book.sheets.some((n) => n.toUpperCase() === name.toUpperCase()))
    refuse(
      "That sheet name is already in use.",
      "이미 사용 중인 시트 이름입니다.",
    );
}
// Allocate each identifier independently. A sheet ID, relationship ID and
// physical filename need not agree after a user deletes or moves a sheet.
export function registerSheet({ book, files }, name) {
  verifyName(book, name);
  const workbook = xml(files[bookPath]),
    relationships = xml(files[linkPath]),
    types = xml(files[typePath]);
  const names = new Set(Object.keys(files).map((n) => n.toLowerCase()));
  const ids = new Set(
    tags(relationships, "Relationship").map((r) => r.getAttribute("Id")),
  );
  const sheets = tags(workbook, "sheets")[0];
  let id = 1;
  for (const node of tags(sheets, "sheet"))
    id = Math.max(id, Number(node.getAttribute("sheetId")) + 1);
  if (!Number.isSafeInteger(id) || id > 65534) unsupported();
  let index = 1,
    r = 1;
  while (names.has(sheetFolder + "sheet" + index + ".xml")) index++;
  while (ids.has("rId" + r)) r++;
  const path = sheetFolder + "sheet" + index + ".xml";
  const sheet = element(sheets, "sheet", { name, sheetId: id });
  sheet.setAttributeNS(rel, "r:id", "rId" + r);
  sheets.append(sheet);
  const root = relationships.documentElement;
  root.append(
    element(root, "Relationship", {
      Id: "rId" + r,
      Type: rel + "/worksheet",
      Target: path.slice(3),
    }),
  );
  const registry = types.documentElement;
  registry.append(
    element(registry, "Override", {
      PartName: "/" + path,
      ContentType: kind + "worksheet+xml",
    }),
  );
  return {
    path,
    changes: {
      [typePath]: serialize(types),
      [bookPath]: serialize(workbook),
      [linkPath]: serialize(relationships),
    },
  };
}
