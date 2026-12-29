// Verify the document that leaves the publisher, and then the smaller
// document created by a reader. Search visibility alone cannot establish
// that a hidden row, staff note or old guide is absent from a file.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { AxeBuilder } from "@axe-core/playwright";
import { guideSample } from "./guide-example.js";
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const dir = "work/guide-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
const browser = await engine.launch(),
  contacts = [],
  errors = [];
async function open(url, width, locale = "en-US") {
  const ctx = await browser.newContext({
    offline: url.startsWith("file:"),
    locale,
    reducedMotion: "reduce",
    colorScheme: width === 320 ? "dark" : "light",
    viewport: { width, height: width <= 390 ? 820 : 994 },
  });
  ctx.setDefaultTimeout(10000);
  const p = await ctx.newPage();
  if (url.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) contacts.push(r.url().slice(0, 75));
    });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
async function save(p, selector, name) {
  const next = p.waitForEvent("download");
  await p.click(selector);
  const path = dir + name + ".html";
  await (await next).saveAs(path);
  return path;
}
const data = (file) =>
  JSON.parse(
    readFileSync(file, "utf8").match(
      /<script type="application\/json" id="guidePayload">([\s\S]*?)<\/script>/,
    )[1],
  );
async function audit(p) {
  const overflow = await p.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("dialog[open]")]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.id || "body"),
  );
  assert.deepEqual(overflow, []);
  if (engine !== chromium) return;
  const result = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 3).map((n) => n.target),
    ]),
    [],
  );
}
try {
  const author = await open(base + "#guide", 1320);
  await author.waitForSelector(".record");
  const sample = guideSample(false);
  // Independent expectation from the public programme, excluding staff setup.
  const expected = sample.table.rows
    .filter((r) => r[5] === "Yes")
    .map((r) => r.slice(0, 5));
  await author.click("#guideEdit");
  await audit(author);
  await author.click("#guidePrepare");
  await author.waitForSelector("#guideReview[open]");
  const full = await save(author, "#guideDownload", "programme");
  assert.deepEqual(data(full).rows, expected);
  assert.deepEqual(data(full).keys, sample.table.keys.slice(0, 5));
  assert.doesNotMatch(
    readFileSync(full, "utf8"),
    /CREW-|STAFF-Q17|Staff setup|Internal note|guideEditor/,
  );
  // On switching to a projection with no Publish column, the old filter
  // must keep precisely its rows instead of silently republishing all 13.
  await author.click("#guideOutput");
  await author.waitForSelector("#guideHeld:visible");
  await author.click("#guideAll");
  await author.click("#guideAll");
  await author.click("#guidePrepare");
  const projected = await save(author, "#guideDownload", "selected-output");
  assert.deepEqual(data(projected).rows, expected);
  assert.doesNotMatch(readFileSync(projected, "utf8"), /STAFF-Q17|Staff setup/);
  await author.click("#guideUnpin");
  await author.locator(".search input").fill("Maya");
  await author.selectOption("#guideHeading", "1");
  await author.waitForSelector("#guideHeld:visible");
  await author.fill("#guideTitle", "One host · </script> & <b>Lab</b>");
  await author.click("#guidePrepare");
  const changed = await save(author, "#guideDownload", "host");
  assert.deepEqual(
    data(changed).rows,
    expected.filter((row) => row[4] === "Maya Chen"),
  );
  const edited = await open(pathToFileURL(changed).href, 320);
  assert.equal(
    await edited.innerText("h1"),
    "One host · </script> & <b>Lab</b>",
  );
  assert.equal(await edited.locator("h1 b").count(), 0);
  await edited.context().close();
  await author.context().close();
  // A person keeps picks made under different filters, reverses their
  // order and sends them to someone with no access to the original file.
  const guest = await open(pathToFileURL(full).href, 320);
  await guest.locator(".search input").fill("paper 10:30");
  await guest.click(".pick");
  await guest.locator(".search input").fill("Sketching");
  await guest.click(".pick");
  await guest.click("#myPicks");
  assert.deepEqual(await guest.locator(".record h2").allTextContents(), [
    expected[0][1],
    expected[3][1],
  ]);
  await guest.click(".sort button:first-of-type");
  await guest.click("#switchLayout");
  await audit(guest);
  await guest.click("#saveCopy");
  const picks = await save(guest, "dialog .save", "picks");
  assert.deepEqual(data(picks).rows, [expected[3], expected[0]]);
  assert.doesNotMatch(
    readFileSync(picks, "utf8"),
    /Maya Chen|Recording rain|paper 10:30/i,
  );
  const recipient = await open(pathToFileURL(picks).href, 390);
  assert.deepEqual(await recipient.locator(".record h2").allTextContents(), [
    expected[3][1],
    expected[0][1],
  ]);
  await recipient.fill(".search input", "Maya");
  await recipient.waitForSelector("li.empty");
  assert.ok(await recipient.isDisabled("#saveCopy"));
  await recipient.context().close();
  await guest.click("#myPicks");
  await guest.click("#saveCopy");
  await guest.waitForSelector("dialog .options:visible");
  await audit(guest);
  const fromAll = await save(guest, "dialog .save", "default-picks");
  assert.deepEqual(data(fromAll).rows, [expected[3], expected[0]]);
  await guest.context().close();
  const mobile = await open(base + "#guide", 390, "ko-KR");
  await mobile.fill(".search input", "김하늘");
  await mobile.click("#guidePrepare");
  await audit(mobile);
  await mobile.keyboard.press("Escape");
  await mobile.locator(".categories button").nth(3).click();
  await mobile.click("#guidePrepare");
  const single = await save(mobile, "#guideDownload", "korean");
  assert.deepEqual(data(single).rows, [
    ["14:10", "빗소리 채집", "소리", "소리방", "김하늘"],
  ]);
  assert.deepEqual(contacts, []);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "The full guide, projected guide, re-ordered bookmark copies and Korean subset contained only the intended complete records. A fresh reader opened each copy offline.",
  );
} finally {
  await browser.close();
}
