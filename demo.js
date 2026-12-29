import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
const size = { width: 1440, height: 1080 };
const page = await browser.newPage({
  viewport: size,
  recordVideo: { dir: "work", size },
});
const video = page.video();
const pause = (ms) => page.waitForTimeout(ms);
try {
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "docs/preview.png" });
  await page.click("#rawView");
  await page.fill(
    "#raw",
    "Product,SKU,Stock\nCedar Lamp,LT302,41\nCloud Chair,CH217,37\nWave Desk,DK201,89\nSunset Rug,RG402,12",
  );
  await page.click("#tableView");
  await page.click("#settings");
  await page.fill("#name", "Link");
  await page.click("#settings");
  await page.focus("#example");
  await pause(900);
  await page
    .locator("#example")
    .pressSequentially("shop.example/cedar-lamp/LT302", { delay: 98 });
  assert.match(await page.innerText("#out"), /cloud-chair\/CH217/);
  await pause(1900);
  await page.locator("#example").blur();
  await page.locator("#out .token").first().hover();
  await pause(1200);
  await page.click("#pack");
  await page.fill("#toolTitle", "Product links");
  await pause(1700);
  const d = page.waitForEvent("download");
  await page.click("#confirm");
  await (await d).saveAs("work/links.html");
  await pause(600);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL("work/links.html").href);
  await pause(1100);
  await page.fill(
    "#raw",
    "SKU,Product\nBS104,Book Shelf\nPN019,Black Pen\nBL250,Pendant Light\nFD921,Folding Table",
  );
  assert.match(await page.innerText("#out"), /book-shelf\/BS104/);
  await pause(1700);
  await page.selectOption("#format", "json");
  await pause(2200);
} finally {
  await page.close();
  await browser.close();
}
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-y",
  "-i",
  await video.path(),
  "-c:v",
  "libx264",
  "-crf",
  "16",
  "-pix_fmt",
  "yuv420p",
  "-movflags",
  "+faststart",
  "work/omni-demo.mp4",
]);
