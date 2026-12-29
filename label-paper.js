import { encode } from "uqr";
import { colors, dimensions } from "./label-layout.js";
import { tr } from "./locale.js";

function element(cls, text) {
  const node = document.createElement("div");
  node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function svg(name, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs))
    node.setAttribute(key, value);
  return node;
}
// Encode the literal text with a four-module quiet zone. Restrict density
// so a compact printed card does not contain a miniature high-version code.
export function qr(value) {
  const { size, data } = encode(value, { border: 4, ecc: "M", maxVersion: 8 });
  const code = svg("svg", {
    class: "printQR",
    viewBox: "0 0 " + size + " " + size,
    "aria-label": tr("QR code", "QR 코드"),
    role: "img",
  });
  code.append(svg("rect", { width: size, height: size, fill: "#fff" }));
  let d = "";
  data.forEach((line, y) => {
    for (let x = 0; x < size;) {
      if (!line[x]) {
        x++;
        continue;
      }
      const start = x;
      while (line[x]) x++;
      d += "M" + start + " " + y + "h" + (x - start) + "v1H" + start + "z";
    }
  });
  code.append(svg("path", { d, fill: "#000" }));
  return code;
}
function wave() {
  const mark = svg("svg", {
    class: "printWave",
    viewBox: "0 0 120 44",
    "aria-hidden": "true",
    preserveAspectRatio: "none",
  });
  for (let i = 0; i < 12; i++) {
    mark.append(
      svg("path", {
        d:
          "M-3 " +
          (4 + i * 3) +
          "C38 " +
          (59 - i * 4) +
          " 60 " +
          (i * 4 - 16) +
          " 123 " +
          (41 - i * 3),
        fill: "none",
        stroke: "currentColor",
        "stroke-width": 1,
      }),
    );
  }
  return mark;
}
export function card(layout, keys, row) {
  const { style, color, heading } = layout;
  const slot = (name) =>
    layout[name] === null ? "" : row[keys.indexOf(layout[name])];
  const title = slot("headline"),
    detail = slot("detail"),
    code = slot("code"),
    value = slot("qr");
  if (!title?.trim())
    throw Error(tr("The headline is empty.", "제목이 비어 있습니다."));
  if (
    [title, detail, code].some(
      (v) => v.length > 512 || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(v),
    )
  )
    throw Error(
      tr(
        "Text is too long or contains control characters.",
        "글이 너무 길거나 제어 문자가 있습니다.",
      ),
    );
  const card = element("printCard card-" + style + " card-" + color);
  const { width, height } = dimensions(layout);
  card.style.setProperty("--cardColor", colors[color]);
  card.style.width = width + "mm";
  card.style.height = height + "mm";
  const top = element("printTop");
  top.append(element("printHeading", heading), wave());
  const body = element("printMain"),
    copy = element("printCopy");
  copy.append(element("printTitle", title));
  if (detail) copy.append(element("printDetail", detail));
  body.append(copy);
  if (layout.qr != null) {
    if (!value.trim())
      throw Error(tr("QR content is empty.", "QR에 넣을 값이 없습니다."));
    try {
      if (value.length > 256) throw Error();
      body.append(qr(value));
    } catch {
      throw Error(
        tr(
          "Choose a shorter value for this QR code.",
          "QR에 더 짧은 값을 넣어 주세요.",
        ),
      );
    }
  }
  const bottom = element("printBottom");
  bottom.append(element("printCode", code), element("printMotif"));
  card.append(top, body, bottom);
  return card;
}

function wide(node) {
  return node.scrollWidth > node.clientWidth + 1;
}
function tall(node) {
  return node.scrollHeight > node.clientHeight + 1;
}
// Always measure attached nodes in physical units, not scaled preview pixels.
// Group layout reads and writes to avoid a full reflow per card.
export function fit(cards) {
  let remaining = cards;
  for (const scale of [1, 0.9, 0.8, 0.7]) {
    for (const node of remaining) node.style.setProperty("--printScale", scale);
    remaining = remaining.filter((node) => {
      const copy = node.querySelector(".printCopy");
      // Only the copy group is vertically constrained. Ink extents of an
      // individual line can exceed its line box without clipping the text.
      return (
        wide(node.querySelector(".printCode")) ||
        wide(node.querySelector(".printHeading")) ||
        tall(copy) ||
        wide(copy) ||
        tall(node.querySelector(".printMain")) ||
        tall(node.querySelector(".printTop")) ||
        tall(node.querySelector(".printBottom")) ||
        Array.from(copy.children).some(wide)
      );
    });
    if (!remaining.length) return -1;
  }
  return cards.indexOf(remaining[0]);
}
export function newSheet(layout) {
  const { width, height, cols, rows, left, top, gap, paperWidth, paperHeight } =
    dimensions(layout);
  const page = element("labelPage");
  Object.assign(page.style, {
    width: paperWidth + "mm",
    height: paperHeight - 0.6 + "mm",
    gridTemplateColumns: "repeat(" + cols + "," + width + "mm)",
    gridTemplateRows: "repeat(" + rows + "," + height + "mm)",
    gap: gap + "mm",
    padding: top + "mm 0 0 " + left + "mm",
  });
  return page;
}
export function sheetFile(root) {
  // Restrictive static document. Only the validated sheets and embedded
  // fonts are serialized. The Studio, input table and rule scripts stay out.
  const styles = ["typefaces", "labelPaper", "pageRule"]
    .map((id) => document.getElementById(id).textContent)
    .join("\n");
  return (
    '<!doctype html><html lang="' +
    document.documentElement.lang +
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; font-src data:; base-uri \'none\'"><title>OMNI • ' +
    tr("Print sheets", "인쇄용 라벨") +
    "</title><style>" +
    styles +
    '</style></head><body class="labelFile">' +
    root.innerHTML +
    "</body></html>"
  );
}
