import { decorate, fonts } from "./art.js";
import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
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
  read("LICENSE", "utf8") +
  "\n" +
  read("NOTICE", "utf8") +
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
  decorate(read("index.html", "utf8"))
    .replace("/*STYLE*/", () => fonts() + read("style.css", "utf8"))
    .replace(
      "/*APP*/",
      () =>
        js +
        "\n/*\n" +
        read("LICENSE", "utf8") +
        "\n" +
        read("NOTICE", "utf8") +
        "\n*/",
    ),
);
