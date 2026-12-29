// A late match must identify the real cell and its actual contributors.
// A search may not stop at the 150-row preview, leak dropped source fields,
// or report a partial result when a later lookup value fails conversion.
import { chromium, webkit, firefox } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const browser = await engine.launch();
const errors = [];
async function page(locale, width, height, colorScheme) {
  const ctx = await browser.newContext({
    locale,
    viewport: { width, height },
    colorScheme,
    reducedMotion: "reduce",
  });
  ctx.setDefaultTimeout(10000);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", async (d) => {
    errors.push(d.message());
    await d.dismiss();
  });
  return p;
}
async function audit(p) {
  if (engine !== chromium) return;
  const r = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    r.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]),
    [],
  );
}
async function download(p) {
  const result = p.waitForEvent("download");
  await p.click("#download");
  return readFileSync(await (await result).path(), "utf8").replace(
    /^\ufeff/,
    "",
  );
}
async function find(p, value, counts) {
  await p.fill("#resultQuery", value);
  await p.press("#resultQuery", "Enter");
  await p.locator("#resultHits").filter({ hasText: counts }).waitFor();
}
const focus = "#resultCells button[tabindex='0']";
try {
  const demo = await page("en-US", 1440, 960, "light");
  await demo.goto(base + "#origin");
  await demo.waitForSelector("#valueDetails[open]");
  assert.equal(await demo.innerText("#detailValue"), "09:00 to 10:00");
  assert.deepEqual(await demo.locator("#detailRoute div").allTextContents(), [
    "Dispatch · row 10Desk · A1",
    "Pickup · row 1Desk · A1",
  ]);
  await demo.click("#detailReference");
  await demo
    .locator("#joinRows [aria-current=true]")
    .filter({ hasText: "0460" })
    .waitFor();
  assert.match(
    await demo.innerText("#joinRows [aria-current=true]"),
    /A1 → #1/,
  );
  await demo.click("#joinClose");
  const original = await download(demo);
  assert.match(
    original,
    /0460,#0004 \/ 부산,09:00 to 10:00,"North hall, first floor"/,
  );
  await demo.click("#fileMode");
  assert.equal(await demo.textContent("#out"), original);
  await demo.click("#dataMode");
  await demo.press(focus, "ArrowLeft");
  await demo.keyboard.press("Enter");
  assert.equal(await demo.innerText("#detailValue"), "#0004 / 부산");
  assert.equal(await demo.innerText("#detailSteps mark"), "0004");
  await audit(demo);
  await demo.click('#detailStrip [data-segment="3"]');
  await demo.click("#detailNext");
  assert.equal(await demo.innerText("#detailNumber"), "11 / 12");
  await demo.click("#detailPrev");
  await demo.click("#detailSource");
  assert.equal(
    await demo.innerText("#sheet tr.selected td.fromResult"),
    "부산",
  );
  await demo.click(focus);
  await demo.click("#detailEdit");
  assert.equal(await demo.innerText("#traceCount"), "10 / 12");
  assert.equal(await demo.innerText("#traceOrigin mark"), "0004");
  await demo.selectOption(".traceOperationHead select", "digits");
  await demo.click("#traceApply:enabled");
  assert.match(await download(demo), /0460,#90004 \/ 부산,09:00 to 10:00/);
  await demo.click("#undo");
  assert.equal(await download(demo), original);
  await demo.context().close();

  const m = await page("ko-KR", 320, 690, "dark");
  await m.goto(base);
  await m.click("#rawView");
  const code = "가을";
  const raw = [
    "SKU,Private",
    ...Array.from(
      { length: 2183 },
      (_, i) =>
        "OK-" +
        (i === 1705 ? code : i === 2182 ? code.normalize("NFD") : i) +
        ",HIDDEN-" +
        i,
    ),
  ].join("\n");
  await m.fill("#raw", raw);
  await m.fill("#rule", "*{{SKU|part:2:-}}");
  await m.click("#findOutput");
  await find(m, "HIDDEN-", "일치 없음");
  await find(m, code, "1 / 2");
  assert.equal(await m.getAttribute(focus, "data-row"), "1705");
  await m.press("#resultQuery", "Shift+Enter");
  await m.locator(focus + '[data-row="2182"]').waitFor();
  assert.equal(
    await m.textContent(focus + " .dataValue"),
    "*" + code.normalize("NFD"),
  );
  assert.equal(await m.innerText("#index"), "2183 / 2183");
  assert.ok(
    await m
      .locator("#resultViews")
      .evaluate(
        (e) =>
          e.scrollWidth <= e.clientWidth &&
          document.documentElement.scrollWidth === window.innerWidth,
      ),
  );
  await audit(m);
  await m.click(focus);
  assert.equal(
    await m.textContent("#detailValue"),
    "*" + code.normalize("NFD"),
  );
  assert.doesNotMatch(await m.innerText("#valueDetails"), /HIDDEN/);
  assert.ok(
    await m
      .locator("#valueDetails")
      .evaluate((e) => e.scrollWidth <= e.clientWidth),
  );
  await m.click("#detailClose");
  await m.fill("#rule", "{{SKU|take:1:2}}");
  await find(m, code, "일치 없음");
  await m.click("#closeHits");
  await m.click("#reset");
  await m.click("#rawView");
  const width = 19;
  const headers = Array.from({ length: width }, (_, j) => "Field " + j).join(
    ",",
  );
  const rows = Array.from({ length: 40 }, (_, i) =>
    Array.from({ length: width }, (_, j) =>
      i === 39 && j === 18 ? "  =2+3" : i + "-" + j,
    ).join(","),
  );
  await m.fill("#raw", [headers, ...rows].join("\n"));
  await m.selectOption("#format", "csv");
  await m.click("#dataMode");
  await m.press(focus, "Control+End");
  assert.equal(await m.textContent(focus + " .dataValue"), "  =2+3");
  await m.keyboard.press("Enter");
  assert.ok(await m.isVisible("#detailSafe"));
  assert.equal(await m.textContent("#detailValue"), "  =2+3");
  await m.click("#detailClose");
  assert.match(await download(m), /,"'  =2\+3"$/);
  await m.press(focus, "Control+Home");
  assert.equal(await m.textContent(focus + " .dataValue"), "0-0");
  await m.context().close();

  // A bad value belongs to a reference row. Opening the source editor for
  // the synthetic field would focus a nonexistent input and lose context.
  const p = await page("en-US", 1220, 840, "light");
  await p.goto(base);
  await p.click("#rawView");
  await p.fill(
    "#raw",
    [
      "Order,Desk",
      ...Array.from(
        { length: 2109 },
        (_, i) => i + "," + (i === 2108 ? "B" : "A"),
      ),
    ].join("\n"),
  );
  await p.fill("#rule", "{{Order}}");
  await p.click("#joinOpen");
  await p.fill("#joinPaste", "Desk,Window\nA,Mon-9am\nB,Closed");
  await p.click("#joinRead");
  await p.check('#joinFields input[value="Window"]');
  await p.uncheck("#joinAppend");
  await p.click("#joinApply:enabled");
  await p.fill("#rule", "{{Window|part:2:-}}");
  await p.click("#findOutput");
  await p.fill("#resultQuery", "9am");
  await p.press("#resultQuery", "Enter");
  const repair = p
    .locator("#out button")
    .filter({ hasText: "Review reference" });
  await repair.waitFor();
  assert.match(await repair.innerText(), /2109/);
  assert.ok(await p.isHidden("#resultViews"));
  await repair.click();
  await p
    .locator("#joinRows [aria-current=true]")
    .filter({ hasText: "Closed" })
    .waitFor();
  assert.match(await p.innerText("#joinRows [aria-current=true]"), /B → #2/);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "A joined cell led to its exact reference row. Trace edits and undo preserved CSV bytes. Mobile search reached normalized values past row 2,000, excluded private fields and found a late reference error.",
  );
} finally {
  await browser.close();
}
