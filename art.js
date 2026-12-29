import * as icons from "lucide";
import { readFileSync } from "node:fs";
function icon(_, name) {
  const pieces = icons[name];
  if (!pieces) throw Error("Missing icon " + name);
  return (
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round">' +
    pieces
      .map(
        ([tag, attrs]) =>
          "<" +
          tag +
          " " +
          Object.entries(attrs)
            .map(([key, val]) => key + '="' + val + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
function wave() {
  const strands = Array.from({ length: 23 }, (_, i) => {
    const n = i / 22;
    return (
      '<path d="M 0 ' +
      (28 + n * 84) +
      " C 88 " +
      (-65 + 195 * n) +
      " 134 " +
      (160 - 150 * n) +
      " 200 " +
      (65 - n * 15) +
      " S 300 " +
      (-32 + 180 * n) +
      " 390 " +
      (52 + 20 * n) +
      '" stroke="url(#ink)" stroke-width="1.4" stroke-opacity="' +
      (0.35 + 0.6 * n) +
      '" />'
    );
  }).join("");
  return (
    '<svg viewBox="0 0 390 142" fill="none"><defs><linearGradient id="ink"><stop stop-color="#5f51ee" stop-opacity="0"/><stop offset=".26" stop-color="#6b5cff"/><stop offset=".64" stop-color="#2b80fa"/><stop offset=".85" stop-color="#10bea8"/><stop offset="1" stop-color="#10bea8" stop-opacity="0"/></linearGradient></defs>' +
    strands +
    "</svg>"
  );
}
export function decorate(html) {
  const mark = html.match(/<strong class="brand">(<svg[^]*?<\/svg>)/)?.[1];
  if (mark) {
    const icon = mark.replace(
      "<svg ",
      '<svg xmlns="http://www.w3.org/2000/svg" ',
    );
    html = html.replace(
      "<title>",
      '<link rel="icon" href="data:image/svg+xml,' +
        encodeURIComponent(icon) +
        '"><title>',
    );
  }
  return html.replace(/@icon\((\w+)\)/g, icon).replace("@wave", wave());
}
export function fonts() {
  return ["manrope", "jetbrains-mono"]
    .map(
      (name) =>
        "@font-face{font-family:" +
        name +
        ";font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64," +
        readFileSync(
          "node_modules/@fontsource-variable/" +
            name +
            "/files/" +
            name +
            "-latin-wght-normal.woff2",
        ).toString("base64") +
        ') format("woff2")}',
    )
    .join("");
}
