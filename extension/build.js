import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
import { zipSync } from "fflate";
const root = "dist/extension/";
mkdirSync(root, { recursive: true });
const html = read("dist/index.html", "utf8");
const page = html
  .replace(/<script>[^]*<\/script>/, '<script src="ui.js"></script>')
  .replace("script-src 'unsafe-inline'", "script-src 'self'")
  .replace(
    "<main>",
    '<div class="extension"><small role="status" id="selectionStatus"></small><button class="dark" id="replace" hidden>Replace selection</button></div><main>',
  )
  .replace(
    "</head>",
    () => "<style>" + read("extension/popup.css", "utf8") + "</style></head>",
  );
write(root + "popup.html", page);
await build({
  stdin: {
    contents: 'import "./app.js";import "./extension/popup.js"',
    resolveDir: process.cwd(),
  },
  define: {
    __OMNI_DISPATCH__: JSON.stringify(
      read("examples/OMNI-Dispatch.xlsx").toString("base64"),
    ),
  },
  bundle: true,
  minify: true,
  outfile: root + "ui.js",
});
const files = {};
for (const name of [
  "manifest.json",
  ...Object.values(JSON.parse(read("extension/manifest.json", "utf8")).icons),
  "worker.js",
  "LICENSE",
  "NOTICE",
  "popup.html",
  "ui.js",
]) {
  if (!["popup.html", "ui.js"].includes(name))
    write(
      root + name,
      read(
        name.endsWith("json") || name.endsWith(".js") || name.endsWith(".png")
          ? "extension/" + name
          : name,
      ),
    );
  files[name] = read(root + name);
}
write("dist/OMNI-Selection.zip", zipSync(files));
