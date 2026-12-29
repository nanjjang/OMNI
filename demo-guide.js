// Run after npm run build. Produce the two public examples by clicking
// through the same offline editor that a visitor uses. CI runs --check
// to detect a stale reader, accidentally added field or missing selection.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { guideSample } from "./guide-example.js";

const check = process.argv.includes("--check");
const base =
  process.argv.find((s) => /^https?:/.test(s)) ||
  pathToFileURL("dist/index.html").href;
const browser = await chromium.launch();
const failed = [];
try {
  for (const ko of [false, true]) {
    const suffix = ko ? "-ko" : "";
    const output = "work/OMNI-Guide" + suffix + ".html";
    const site = "docs/guide" + suffix;
    const { table, form } = guideSample(ko);
    const intended = table.rows
      .filter((r) => r[5] === form.scope.value)
      .map((r) => r.slice(0, 5));
    const context = await browser.newContext({
      viewport: { width: 1456, height: 992 },
      locale: ko ? "ko-KR" : "en-US",
      colorScheme: "light",
      reducedMotion: "reduce",
      offline: base.startsWith("file:"),
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => failed.push(e.message));
    page.setDefaultTimeout(12500);
    await page.goto(base + "#guide");
    await page.waitForSelector(".record");
    const shot = async (name) => {
      if (check) return;
      await page.mouse.move(1, 1);
      await page.evaluate(() => document.fonts.ready);
      if (name !== "guide-editor") {
        const bottom = await page
          .locator(".record")
          .nth(name === "guide" ? 5 : 1)
          .evaluate((el) => el.getBoundingClientRect().bottom);
        await page.setViewportSize({
          width: page.viewportSize().width,
          height: Math.ceil(bottom) + 12,
        });
      }
      await page.screenshot({ path: "work/" + name + suffix + ".png" });
    };
    await page.click("#guideEdit");
    await shot("guide-editor");
    await page.click("#guidePrepare");
    const waiting = page.waitForEvent("download");
    await page.click("#guideDownload");
    await (await waiting).saveAs(output);
    await context.setOffline(true);
    await page.setViewportSize({ width: 1260, height: 947 });
    await page.goto(pathToFileURL(output).href);
    await page.waitForSelector(".record");
    const full = JSON.parse(await page.textContent("#guidePayload"));
    assert.deepEqual(full.rows, intended);
    assert.deepEqual(full.keys, table.keys.slice(0, 5));
    const bytes = readFileSync(output);
    assert.doesNotMatch(
      bytes.toString(),
      /STAFF-Q17|CREW-|Internal note|내부 메모/,
    );
    if (check) {
      assert.ok(
        bytes.equals(readFileSync(site + "/index.html")),
        site +
          " differs from the actual export. Run node demo-guide.js after building.",
      );
    } else {
      mkdirSync(site, { recursive: true });
      writeFileSync(site + "/index.html", bytes);
    }
    // Pick two sessions on opposite sides of the private entry.
    await page.locator(".record .pick").nth(1).click();
    await page.locator(".record .pick").nth(7).click();
    await page.evaluate(() => scrollTo(0, 0));
    await page.click("#switchLayout");
    await shot("guide");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("#myPicks");
    assert.deepEqual(await page.locator(".record h2").allTextContents(), [
      intended[1][1],
      intended[7][1],
    ]);
    await shot("guide-phone");
    await page.click("#saveCopy");
    const again = page.waitForEvent("download");
    await page.click("dialog .save");
    const copy = "work/OMNI-My-Day" + suffix + ".html";
    await (await again).saveAs(copy);
    await page.goto(pathToFileURL(copy).href);
    await page.waitForSelector(".record");
    assert.deepEqual(JSON.parse(await page.textContent("#guidePayload")).rows, [
      intended[1],
      intended[7],
    ]);
    console.log(
      site,
      bytes.length,
      "bytes. Two bookmarked workshops reopened offline without the other workshops or any internal notes.",
    );
    await context.close();
  }
  assert.deepEqual(failed, []);
} finally {
  await browser.close();
}
