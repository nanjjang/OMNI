import { build, transform } from "esbuild";
import { decorate } from "./art.js";
import { readFileSync } from "node:fs";
const text = (f) => readFileSync(f, "utf8").replaceAll("\r\n", "\n");

export async function reviewTemplate() {
  const css = await transform(
    text("review-page.css") + text("review-display.css"),
    {
      loader: "css",
      minify: true,
    },
  );
  const runtime = await build({
    entryPoints: ["review-page-runtime.js"],
    bundle: true,
    minify: true,
    write: false,
    supported: { "template-literal": false, "inline-script": true },
  });
  const js = runtime.outputFiles[0].text + "\n/*\n" + text("LICENSE") + "\n*/";
  if (/<\/script/i.test(js) || /<\/style/i.test(css.code))
    throw Error("Review app contains an HTML terminator");
  const brand = text("index.html").match(
    /<strong class="brand">.*?<\/strong>/,
  )[0];
  return decorate(
    text("review-page.html")
      .replace("@@BRAND@@", () => brand)
      .replace("<!--REVIEW_QR-->", () => text("review-display.html")),
  )
    .replace("@@PAGE_CSS@@", () => css.code)
    .replace("@@PAGE_JS@@", () => js);
}
