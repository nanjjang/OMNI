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
    '<div class="extension"><small id="selectionStatus"></small><button id="replace" hidden>Replace selection</button></div><main>',
  )
  .replace(
    "</style>",
    "body{width:780px}#nodeTool,.jump,.flow,.introcopy,.utility,.actions,#pack,footer{display:none!important}.nav{min-height:42px}.sourcebody{padding:6px}.top{padding:6px}.grid{grid-template-columns:1fr 1fr}.intro{display:none}.editbody{gap:4px;padding:6px}.extension{display:flex;align-items:center;justify-content:space-between;padding:4px 20px}.intro>div:first-child,#pack,footer,header a{display:none}.intro{margin:4px 0}header{height:44px}.grid{gap:8px}article{padding:9px}button,select{padding:5px 7px}#raw{height:105px}textarea{height:50px}#out{max-height:130px}</style>",
  );
write(root + "popup.html", page);
await build({
  stdin: {
    contents: 'import "./app.js";import "./extension/popup.js"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  outfile: root + "ui.js",
});
const files = {};
for (const name of [
  "manifest.json",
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
        name.endsWith("json") || name.endsWith(".js")
          ? "extension/" + name
          : name,
      ),
    );
  files[name] = read(root + name);
}
write("dist/OMNI-Selection.zip", zipSync(files));
