import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { workbook } from "./xlsx.js";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
mkdirSync("work", { recursive: true });
const keys = ["출발", "도착", "운송장"];
const rows = [
  ["서울", "서울", "KR001"],
  ["수원", "대전", "KR002"],
  ["광주", "부산", "KR003"],
  ["울산", "인천", "KR004"],
];
writeFileSync("work/south.xlsx", workbook({ keys, rows }));
writeFileSync(
  "work/north.csv",
  "출발,도착,운송장\n제주,대구,KR005\n서울,강릉,KR006",
);
const browser = await chromium.launch();
const size = { width: 1260, height: 1050 };
const p = await browser.newPage({
  locale: "ko-KR",
  viewport: size,
  recordVideo: { dir: "work", size },
});
const video = p.video();
const hold = (ms) => p.waitForTimeout(ms);
try {
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.click("#rawView");
  await p.fill("#raw", [keys, ...rows].map((r) => r.join(",")).join("\n"));
  await p.click("#tableView");
  await p.click("#settings");
  await p.fill("#name", "배송지");
  await p.click("#settings");
  await hold(900);
  await p.fill("#example", "KR001 → 서울");
  assert.ok(await p.isDisabled("#download"));
  await hold(1800);
  await p.click("#pin");
  await hold(850);
  await p.fill("#example", "KR002 → 대전");
  assert.match(await p.innerText("#out"), /KR003 → 부산/);
  await hold(2100);
  await p.click("#batchOpen");
  await hold(750);
  await p.setInputFiles("#batchFiles", ["work/south.xlsx", "work/north.csv"]);
  await p.selectOption("#batchFormat", "json");
  await p.check("#applyRecipe");
  await hold(1400);
  const d = p.waitForEvent("download");
  await p.click("#runBatch");
  const zip = unzipSync(readFileSync(await (await d).path()));
  assert.equal(
    JSON.parse(strFromU8(zip["002-north.json"]))[1].배송지,
    "KR006 → 강릉",
  );
  await hold(1800);
  await p.click("#batchClose");
  await p.click("#rawView");
  await p.fill("#raw", readFileSync("work/north.csv", "utf8"));
  await p.selectOption("#format", "json");
  await hold(2200);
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
  "work/batch.mp4",
]);
