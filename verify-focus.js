// A compact header should make the first result readable on a laptop.
// Previewing another column must not overwrite raw rows, materialize new
// rules, clear the editor's undo stack or target the wrong visual edit.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { pathToFileURL } from "node:url";
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const b = await engine.launch();
const errors = [];
try {
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 1366, height: 768 },
    offline: base.startsWith("file:"),
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6200);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base);
  await p.evaluate(() => document.fonts.ready);
  await p.click('#quickSamples [data-sample="1"]');
  assert.match(await p.inputValue("#example"), /cedar-lamp\?sku=LT302/);
  await p.keyboard.press("Control+k");
  await p.fill("#query", "집중");
  await p.keyboard.press("Enter");
  await p.waitForSelector('#focusStudio[aria-pressed="true"]');
  const inView = await p.evaluate(() => {
    const out = document.getElementById("out");
    const first =
      out.getBoundingClientRect().top +
      parseFloat(getComputedStyle(out).paddingTop) +
      parseFloat(getComputedStyle(out).lineHeight);
    return (
      first <= innerHeight &&
      document.documentElement.scrollWidth <= innerWidth &&
      window.scrollY === 0
    );
  });
  assert.ok(
    inView,
    "The header and the first output row must both fit before scrolling.",
  );
  await p.click("#liveNext");
  assert.match(await p.inputValue("#example"), /cloud-chair\?sku=CH217/);
  await p.fill("#rule", "{{Product}} / {{SKU}}");
  await p.click("#focusStudio");
  assert.equal(await p.isVisible("#quickSamples"), false);
  await p.click("#add");
  await p.fill("#name", "Cost");
  await p.fill("#rule", "USD {{Price}}");
  const before = await p.textContent("#out");
  await p.selectOption("#switchField", { index: 0 });
  assert.equal(await p.inputValue("#example"), "Cloud Chair / CH217");
  await p.click("#focusStudio");
  await p.selectOption("#switchField", "Cost");
  assert.equal(await p.textContent("#liveValue"), "USD 290");
  assert.equal(await p.textContent("#out"), before);
  await p.click("#undo");
  assert.equal(await p.inputValue("#rule"), "");
  await p.click("#redo");
  assert.equal(await p.textContent("#out"), before);
  await p.click("#focusStudio");
  await p.waitForSelector("#liveInputs [data-field]");
  // Rotate a wide project into a narrow screen. A clipped tab would make
  // the rule editor look as if it belonged to a different output column.
  const heading = "Destination and handover instructions";
  await p.fill("#name", heading);
  await p.click("#add");
  await p.fill("#rule", "{{SKU}}");
  await p.selectOption("#switchField", heading);
  await p.setViewportSize({ width: 320, height: 720 });
  await p.click("#go-editor");
  await p.waitForFunction(() => {
    const list = document.getElementById("tabs"),
      r = list.getBoundingClientRect(),
      a = list.querySelector(".active").getBoundingClientRect();
    return a.left >= r.left - 1 && a.right <= r.right + 1 && a.width >= 80;
  });
  assert.equal(await p.textContent("#tabs .active"), heading);
  assert.equal(await p.inputValue("#rule"), "USD {{Price}}");
  await p.focus("#tabs button:first-child");
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue("#example"), "Cloud Chair / CH217");
  assert.ok(await p.locator("#tabs .active:focus").count());
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.reload();
  await p.click("#rawView");
  const raw = "Order,City,Qty\n0058,Seoul,8\n0093,Busan,4";
  await p.fill("#raw", raw);
  await p.selectOption("#format", "json");
  const original = JSON.parse(await p.innerText("#out"));
  await p.selectOption("#switchField", "City");
  await p.click("#liveNext");
  assert.equal(await p.textContent("#liveValue"), "Busan");
  await p.click("#liveEdit");
  assert.equal(await p.textContent("#traceFull"), "Busan");
  await p.keyboard.press("Escape");
  assert.equal(await p.inputValue("#raw"), raw);
  assert.equal(await p.inputValue("#rule"), "");
  assert.deepEqual(JSON.parse(await p.innerText("#out")), original);
  await p.fill("#rule", "{{Order}} x{{Qty}}");
  assert.equal(await p.textContent("#liveValue"), "0093 x4");
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "The first result fit without scrolling. Preview changes kept the selected record, field edits, undo and raw JSON intact.",
  );
} finally {
  await b.close();
}
