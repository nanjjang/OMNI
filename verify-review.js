// Filtering and paging reorder the display. Decisions must still refer
// to the original cell, and must not contaminate full exports or the source.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { read } from "./engine.js";

const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const browser = await chromium.launch();
mkdirSync("work", { recursive: true });
try {
  const c = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1360, height: 924 },
    reducedMotion: "reduce",
  });
  c.setDefaultTimeout(8500);
  const errors = [];
  c.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const p = await c.newPage();
  const save = async (page, selector, filename) => {
    const next = page.waitForEvent("download");
    await page.click(selector);
    await (await next).saveAs("work/" + filename);
  };
  await p.goto(base + "#review");
  await p.click('[data-decision="0"]');
  await p.click('[data-diff="right only"]');
  await p.click("#selectPage");
  await p.click('[data-diff="all"]');
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "work/review.png" });
  const issues = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    issues.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  await save(p, "#reviewBook", "Reviewed-Orders.xlsx");
  await p.click("#compareClose");
  await p.click("#rawView");
  const values = Array.from({ length: 142 }, (_, i) => [
    String(Math.floor(i / 2)).padStart(5, "0"),
    i % 2 ? "B" : "A",
    "City " + i,
    String(i),
    "Unchanged " + i,
  ]);
  const source = [
    "Order,Part,City,Qty,Notes",
    ...values.map((row) => row.join(",")),
  ].join("\n");
  const updates = values
    .slice()
    .reverse()
    .filter((row) => row[3] !== "29")
    .map(([order, part, city, qty]) =>
      [order, part, qty === "119" ? "=1+1" : qty, "Revised " + qty, "Z1"].join(
        ",",
      ),
    );
  const incoming = [
    "Order,Part,Qty,City,Zone",
    ...updates,
    "00731,V,9,서울,Z2",
  ].join("\n");
  await p.fill("#raw", source);
  await p.click("#compare");
  await p.setInputFiles("#rightFile", {
    name: "revised.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(incoming),
  });
  await p.waitForSelector("#metrics.failed");
  assert.match(await p.innerText("#metrics"), /repeats at rows 1 and 2/);
  assert.equal(await p.isVisible("#reviewBook"), false);
  await p.click("#togglePair");
  await p.waitForSelector('[data-decision="0"]');
  await p.click("#diffNext");
  assert.match(await p.innerText("#diffRange"), /^26–50/);
  await p.fill("#diffQuery", "Revised 119");
  await p.press("#diffQuery", "Enter");
  assert.equal(await p.locator(".diffAfter").count(), 1);
  await p.click(".diffDecision button");
  await p.fill("#diffQuery", "");
  await p.click('[data-diff="left only"]');
  await p.click("#selectPage");
  await p.click('[data-diff="right only"]');
  await p.click(".diffRecord summary");
  assert.match(await p.innerText(".diffRecord"), /서울/);
  await p.click("#selectPage");
  await p.click('[data-diff="selected"]');
  assert.equal(await p.locator(".diffDecision").count(), 3);
  // Refusing to throw away decisions must also restore the key widget.
  p.once("dialog", (d) => d.dismiss());
  await p.selectOption("#leftKey2", "City");
  assert.equal(await p.inputValue("#leftKey2"), "Part");
  assert.equal(await p.locator(".diffDecision").count(), 3);
  await save(p, "#reviewBook", "accepted.xlsx");
  await save(p, "#mergeBook", "comparison-joined.xlsx");
  await save(p, "#diffBook", "comparison-all.csv");
  const entire = read(readFileSync("work/comparison-all.csv", "utf8"));
  assert.equal(entire.rows.length, 144);
  assert.ok(entire.rows.some((row) => row[2] === "Qty" && row[4] === "'=1+1"));
  await p.click("#compareClose");
  assert.equal(await p.inputValue("#raw"), source);
  execFileSync("python", ["test/review.py"], { stdio: "inherit" });
  const mobile = await browser.newPage({
    locale: "ko-KR",
    viewport: { width: 320, height: 720 },
    colorScheme: "dark",
  });
  mobile.setDefaultTimeout(7000);
  await mobile.goto(base + "#gallery");
  await mobile.click('[data-starter="review"]');
  await mobile.click('[data-diff="changed"]');
  await mobile.click("#selectPage");
  await mobile.click('[data-diff="selected"]');
  assert.deepEqual(await mobile.locator(".diffAfter").allTextContents(), [
    "수원",
    "8",
  ]);
  await mobile.locator(".diffDecision button").first().click();
  assert.deepEqual(await mobile.locator(".diffAfter").allTextContents(), ["8"]);
  assert.equal(
    await mobile.evaluate(() =>
      ["changes", "compareDialog"].every((id) => {
        const el = document.getElementById(id);
        return el.scrollWidth <= el.clientWidth;
      }),
    ),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Reviewed a change past the first 100 differences, preserved choices on declined key changes and deselected the exact mobile row.",
  );
} finally {
  await browser.close();
}
