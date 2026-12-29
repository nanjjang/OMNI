import { build, transform } from "esbuild";
import { readFileSync } from "node:fs";
import { decorate } from "./art.js";
const text = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");

// A stack of printed sheets viewed edge on. No remote image or font request.
function leaves() {
  const paths = [];
  for (let i = 0; i < 40; i++) {
    const u = i / 39;
    const cx = 116 + u * 280,
      cy = 89 + u * 74 + 27 * Math.sin(2 * u * Math.PI);
    const angle = 46 * Math.sin(1.53 * Math.PI * u) - 34;
    paths.push(
      '<rect width="132" height="189" x="-66" y="-94.5" rx="18" fill="var(--dusk)" fill-opacity=".36" stroke="url(#folioInk)" stroke-opacity="' +
        (0.36 + 0.6 * u).toFixed(2) +
        '" stroke-width="1.5" transform="translate(' +
        cx.toFixed(1) +
        " " +
        cy.toFixed(1) +
        ") rotate(" +
        angle.toFixed(1) +
        ') skewY(-13)"/>',
    );
  }
  return (
    '<svg viewBox="0 0 510 256" preserveAspectRatio="xMidYMid slice" fill="none"><defs><linearGradient id="folioInk" x1="0%" y1="100%" x2="92%" y2="0%"><stop stop-color="var(--flare)"/><stop offset=".65" stop-color="var(--fade)"/><stop offset="1" stop-color="var(--flare)"/></linearGradient></defs>' +
    paths.join("") +
    "</svg>"
  );
}
export async function guideRuntime() {
  const css = await transform(text("guide-reader.css"), {
    loader: "css",
    minify: true,
  });
  const names = [
    "BookOpen",
    "Moon",
    "Sun",
    "Search",
    "X",
    "Bookmark",
    "Download",
    "ArrowUp",
    "ArrowDown",
    "ArrowDownWideNarrow",
    "LayoutGrid",
    "List",
    "RotateCcw",
    "ChevronLeft",
    "ChevronRight",
    "FileDown",
  ];
  const icons = Object.fromEntries(
    names.map((name) => [name, decorate("@icon(" + name + ")")]),
  );
  const result = await build({
    entryPoints: ["guide-runtime.js"],
    bundle: true,
    minify: true,
    write: false,
    supported: { "template-literal": false, "inline-script": true },
    define: {
      __READER_STYLE__: JSON.stringify(css.code),
      __READER_ART__: JSON.stringify(leaves()),
      __READER_ICONS__: JSON.stringify(icons),
    },
  });
  const source =
    result.outputFiles[0].text + "\n/*\n" + text("LICENSE") + "\n*/";
  if (/<\/script/i.test(source))
    throw Error("Reader contains an HTML script terminator");
  return source;
}
