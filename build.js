import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
const js = (
  await build({
    entryPoints: ["app.js"],
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0].text;
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/index.html",
  read("index.html", "utf8")
    .replace("/*STYLE*/", () => read("style.css", "utf8"))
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
