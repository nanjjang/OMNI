import { buildOffline } from "./offline-build.js";
import { decorate, fonts } from "./art.js";
import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
const text = (path) => read(path, "utf8").replaceAll("\r\n", "\n");
import { nodeBundle } from "./node-bundle.js";
const server = await nodeBundle("standalone.js");
if (!server.includes('"__OMNI_EMBEDDED_RECIPE__"'))
  throw Error("Server export placeholder missing");
const js = (
  await build({
    define: { __OMNI_RUNTIME__: JSON.stringify(server) },
    entryPoints: ["app.js"],
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0].text;
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/index.html",
  decorate(text("index.html"))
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
        text("offline.css"),
    )
    .replace(
      "/*APP*/",
      () => js + "\n/*\n" + text("LICENSE") + "\n" + text("NOTICE") + "\n*/",
    ),
);

buildOffline();
