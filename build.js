import { decorate, fonts } from "./art.js";
import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
const text = (path) => read(path, "utf8").replaceAll("\r\n", "\n");
const server =
  (
    await build({
      entryPoints: ["standalone.js"],
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node22",
      write: false,
      minify: true,
      banner: {
        js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
      },
    })
  ).outputFiles[0].text +
  "\n/*\n" +
  text("LICENSE") +
  "\n" +
  text("NOTICE") +
  "\n*/";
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
        text("gallery.css"),
    )
    .replace(
      "/*APP*/",
      () => js + "\n/*\n" + text("LICENSE") + "\n" + text("NOTICE") + "\n*/",
    ),
);
