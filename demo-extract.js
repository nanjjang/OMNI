import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
const size = { width: 1360, height: 920 };
const p = await browser.newPage({
  locale: "en-US",
  viewport: size,
  recordVideo: { dir: "work", size },
});
const video = p.video();
const wait = (ms) => p.waitForTimeout(ms);
const sample = "Parcel 0041 to Seoul (KR).";
const lines = [
  sample,
  "Parcel 00072 to New York (US).",
  "Parcel 009 to Taipei (TW).",
  "Parcel 0003 to Berlin (DE).",
];
try {
  p.setDefaultTimeout(6000);
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.evaluate(() => document.fonts.ready);
  await p.hover("#extract");
  await wait(800);
  await p.click("#extract");
  await wait(800);
  await p.fill("#lines", lines.join("\n"));
  await wait(1200);
  for (const [i, [value, name]] of [
    ["0041", "Parcel ID"],
    ["Seoul", "City"],
    ["KR", "Country"],
  ].entries()) {
    await p.focus("#selectionLine");
    const start = sample.indexOf(value);
    await p
      .locator("#selectionLine")
      .evaluate((el, pos) => el.setSelectionRange(pos, pos), start);
    for (const ch of value) {
      await p.keyboard.press("Shift+ArrowRight");
      await wait(75);
    }
    await wait(420);
    await p.click("#mark");
    const label = p.locator("#lineTags input").nth(i);
    await label.selectText();
    await label.pressSequentially(name, { delay: 67 });
    await wait(480);
  }
  await p.locator("#lineTags input").last().blur();
  await p.hover("#useRows");
  await p.screenshot({ path: "docs/extract.png" });
  await wait(1400);
  await p.click("#useRows");
  await wait(1500);
  const file = p.waitForEvent("download");
  await p.click("#excel");
  await (await file).saveAs("work/parcel.xlsx");
  await wait(700);
  await p.selectOption("#format", "txt");
  await p
    .locator("#example")
    .pressSequentially("KR / 0041 → Seoul", { delay: 95 });
  assert.equal(
    await p.innerText("#out"),
    "KR / 0041 → Seoul\nUS / 00072 → New York\nTW / 009 → Taipei\nDE / 0003 → Berlin",
  );
  await p.locator("#example").blur();
  await wait(700);
  await p.locator("#out .token").first().hover();
  await wait(1200);
  await p.click("#pack");
  await p
    .locator("#toolTitle")
    .pressSequentially("Parcel labels", { delay: 75 });
  await wait(950);
  const download = p.waitForEvent("download");
  await p.click("#confirm");
  await (await download).saveAs("work/Parcel-Labels.html");
  await p.context().setOffline(true);
  await p.goto(pathToFileURL("work/Parcel-Labels.html").href);
  await wait(1050);
  await p.fill(
    "#raw",
    "Parcel 00145 to Mumbai (IN).\nParcel 0046 to London (GB).\nParcel 0003 to Nairobi (KE).\nParcel 0032 to Oslo (NO).",
  );
  assert.equal(
    await p.innerText("#out"),
    "IN / 00145 → Mumbai\nGB / 0046 → London\nKE / 0003 → Nairobi\nNO / 0032 → Oslo",
  );
  await wait(1300);
  await p.click("#tableView");
  await p.hover("#copy");
  await p.screenshot({ path: "docs/parcel-tool.png" });
  await wait(1800);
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
  "work/OMNI-Extract.mp4",
]);
