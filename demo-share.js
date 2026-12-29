// Film both ends of the same handoff. The isolated context denies clipboard
// permissions, so this recording demonstrates the manual copy path.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
const size = { width: 1350, height: 1000 };
const p = await browser.newPage({
  viewport: size,
  locale: "en-US",
  recordVideo: { dir: "work", size },
  permissions: [],
});
p.setDefaultTimeout(6000);
const video = p.video();
const hold = (ms) => p.waitForTimeout(ms);
const home = pathToFileURL("dist/index.html").href;
try {
  await p.goto(home);
  await p.evaluate(() => document.fonts.ready);
  await hold(650);
  await p.selectOption("#demo", { index: 4 });
  await hold(800);
  const from = p.locator('#choices [data-key="From"]');
  const to = p.locator('#choices [data-key="To"]');
  await from.hover();
  await hold(1080);
  await to.hover();
  await hold(1120);
  await p.screenshot({ path: "docs/pick.png" });
  await to.click();
  assert.match(await p.innerText("#out"), /0003 → Paris/);
  await hold(1700);
  await p.click("#pack");
  await p
    .locator("#toolTitle")
    .pressSequentially("Delivery labels", { delay: 94 });
  await hold(500);
  await p.hover("#shareLink");
  await hold(550);
  await p.click("#shareLink");
  await p.waitForSelector("#manualLink:visible");
  const url = new URL(await p.inputValue("#manualLink"));
  await hold(1800);
  await p.goto("about:blank");
  await p.goto(home + url.hash);
  await hold(1200);
  await p.fill(
    "#raw",
    "Order,To\n0131,Lagos\n0084,Istanbul\n0009,Toronto\n0165,Jakarta\n0113,Tokyo",
  );
  assert.equal(
    await p.innerText("#out"),
    "0131 → Lagos\n0084 → Istanbul\n0009 → Toronto\n0165 → Jakarta\n0113 → Tokyo",
  );
  await hold(1400);
  await p.click("#tableView");
  await hold(500);
  await p.locator("#sheet tr").nth(3).click();
  await hold(1350);
  await p.selectOption("#format", "json");
  await hold(1500);
  const excel = p.waitForEvent("download");
  await p.click("#excel");
  await (await excel).saveAs("work/deliveries.xlsx");
  await hold(1200);
} finally {
  await p.close();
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
  "15",
  "-pix_fmt",
  "yuv420p",
  "-movflags",
  "+faststart",
  "work/OMNI-Share.mp4",
]);
