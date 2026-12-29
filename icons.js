// Recreate application icons directly from the vector used in the header.
// Run after changing the brand mark, with Playwright Chromium installed.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const header = readFileSync("index.html", "utf8");
const svg = header.match(/<strong class="brand">(<svg[^]*?<\/svg>)/)[1];
const browser = await chromium.launch();
const sizes = [16, 32, 48, 128];
const parts = [];
const entries = Buffer.alloc(6 + sizes.length * 16);
entries.writeUInt16LE(1, 2);
entries.writeUInt16LE(sizes.length, 4);
let offset = entries.length;
try {
  const p = await browser.newPage();
  await p.setContent(
    "<style>*{margin:0}svg{width:100vw;height:100vh;display:block}</style>" +
      svg,
  );
  for (const [index, width] of sizes.entries()) {
    await p.setViewportSize({ width, height: width });
    const png = await p.screenshot({
      omitBackground: true,
      path: "extension/omni" + width + ".png",
    });
    const start = 6 + index * 16;
    entries[start] = entries[start + 1] = width;
    entries.writeUInt16LE(1, start + 4);
    entries.writeUInt16LE(32, start + 6);
    entries.writeUInt32LE(png.length, start + 8);
    entries.writeUInt32LE(offset, start + 12);
    offset += png.length;
    parts.push(png);
  }
  for (const [size, name, inset] of [
    [192, "192", 12],
    [512, "512", 12],
    [512, "safe", 17],
  ]) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(
      "<style>*{margin:0}body{box-sizing:border-box;height:100vh;background:white;padding:" +
        inset +
        "vw;border-radius:" +
        (name === "safe" ? "0" : "23vw") +
        "}svg{width:100%;height:100%;display:block}</style>" +
        svg,
    );
    await p.screenshot({
      path: "studio-" + name + ".png",
      omitBackground: true,
    });
  }
  writeFileSync("windows/omni.ico", Buffer.concat([entries, ...parts]));
} finally {
  await browser.close();
}
