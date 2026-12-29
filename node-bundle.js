import { build } from "esbuild";
import { readFileSync } from "node:fs";
const text = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
export async function nodeBundle(entry) {
  const bundle = await build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    charset: "utf8",
    format: "esm",
    target: "node22",
    write: false,
    minify: true,
    banner: {
      js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
    },
  });
  return (
    bundle.outputFiles[0].text +
    "\n/*\n" +
    text("LICENSE") +
    "\n" +
    text("NOTICE") +
    "\n*/"
  );
}
