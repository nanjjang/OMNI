import { deflateSync, strToU8 } from "fflate";
import { buildOffline } from "./offline-build.js";
import { reviewTemplate } from "./review-page-build.js";
import { guideRuntime } from "./guide-build.js";
import { decorate, fonts } from "./art.js";
import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
const text = (path) => read(path, "utf8").replaceAll("\r\n", "\n");
import { nodeBundle } from "./node-bundle.js";
const reader = await guideRuntime();
const server = await nodeBundle("standalone.js");
if (!server.includes('"__OMNI_EMBEDDED_RECIPE__"'))
  throw Error("Server export placeholder missing");
const js = (
  await build({
    define: {
      __OMNI_HANDOUT__: JSON.stringify(text("request-sheet.css")),
      __OMNI_REVIEW__: JSON.stringify(await reviewTemplate()),
      __OMNI_PROJECT__: JSON.stringify(text("examples/Pickup.omni.json")),
      __OMNI_DISPATCH__: JSON.stringify(
        read("examples/OMNI-Dispatch.xlsx").toString("base64"),
      ),
      __OMNI_RUNTIME__: JSON.stringify(
        Buffer.from(deflateSync(strToU8(server), { level: 9 })).toString(
          "base64",
        ),
      ),
    },
    entryPoints: ["app.js"],
    // Emit escaped line breaks in codec tables embedded in HTML.
    supported: { "template-literal": false },
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0].text.replace(
  /[\x00-\x08\x0b\x0c\x0e-\x1f]/g,
  (c) => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0"),
);
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/index.html",
  decorate(
    text("index.html")
      .replace(
        "<!--INTAKE-->",
        () =>
          text("intake.html") +
          text("notes-review.html").replace("<!--PAGE_MAKER-->", () =>
            text("review-maker.html"),
          ) +
          text("review-preview.html") +
          text("review-display.html") +
          text("request-handout.html") +
          text("request-inbox.html") +
          text("review-scan.html") +
          text("reviewed-studio.html") +
          text("workspace.html"),
      )
      .replace("<!--STUDIO_NAV-->", () => text("studio-nav.html"))
      .replace("<!--COMMANDS-->", () => text("studio-search.html"))
      .replace("<!--GUIDE-->", () => text("guide.html"))
      .replace("<!--DOOR-->", () => text("door.html"))
      .replace("<!--PASS-->", () => text("pass.html"))
      .replace("<!--ENTRY-->", () => text("entry.html"))
      .replace("<!--MAKER-->", () => text("entry-maker.html"))
      .replace("<!--ENTRYSHARE-->", () => text("entry-share.html"))
      .replace("<!--LOOKUP-->", () => text("lookup.html"))
      .replace("<!--RESULTS-->", () => text("results.html"))
      .replace("<!--VALUE-->", () => text("value.html")),
  )
    .replace("/*READER*/", () => reader)
    .replace("/*FONTS*/", () => fonts() + "\n/*\n" + text("NOTICE") + "\n*/")
    .replace("/*LABELS*/", () => text("label-sheet.css"))
    .replace(
      "/*STYLE*/",
      () =>
        text("style.css") +
        text("label-ui.css") +
        text("piece.css") +
        text("match.css") +
        text("card.css") +
        text("gallery.css") +
        text("offline.css") +
        text("encoding.css") +
        text("compare.css") +
        text("teach.css") +
        text("workbook.css") +
        text("visual.css") +
        text("lookup.css") +
        text("results.css") +
        text("entry.css") +
        text("pass.css") +
        text("door.css") +
        text("guide.css") +
        text("live-map.css") +
        text("intake.css") +
        text("notes-review.css") +
        text("review-maker.css") +
        text("review-display.css") +
        text("request-handout.css") +
        text("request-inbox.css") +
        text("review-scan.css") +
        text("workspace.css") +
        text("studio-search.css") +
        text("studio-nav.css") +
        text("studio-view.css") +
        text("reviewed-studio.css"),
    )
    .replace(
      "/*APP*/",
      () => js + "\n/*\n" + text("LICENSE") + "\n" + text("NOTICE") + "\n*/",
    ),
);

buildOffline();
