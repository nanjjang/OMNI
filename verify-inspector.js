import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

// A distracting run of duplicates used to hide a late high-risk cell.
// Repair the last record using the keyboard-sized mobile layout and verify
// the revised report does not leak the edited value or keep the old warning.
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({
    locale: "ko-KR",
    viewport: { width: 375, height: 810 },
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.click("#night");
  await p.click("#rawView");
  const rows = Array.from({ length: 1031 }, (_, i) => i + ",같은값");
  rows.push("1031,", "1032,=2+9");
  await p.fill("#raw", ["Order,Item", ...rows].join("\n"));
  await p.fill("#rule", "{{Item}}");
  await p.click("#inspect");
  await p.fill("#auditPage", "207");
  await p.press("#auditPage", "Enter");
  assert.match(await p.innerText("#auditIssues"), /#1033/);
  await p.click('[data-check="formula"]');
  assert.equal(await p.locator(".auditEntry").count(), 1);
  const review = await new AxeBuilder({ page: p })
    .include("#audit")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    review.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  await p.click(".auditEdit");
  const field = p.locator("#recordFields textarea").last();
  assert.equal(await field.inputValue(), "=2+9");
  await field.fill('배송, "수정"');
  await p.click("#recordSave");
  await p.waitForSelector('#checks [data-check="formula"]:disabled');
  const download = p.waitForEvent("download");
  await p.click("#auditDownload");
  const json = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  assert.equal(json.records, 1033);
  assert.equal(json.duplicates, 1030);
  assert.deepEqual(json.issues.at(-1), {
    record: 1032,
    type: "empty",
    field: "Result",
  });
  assert.ok(!JSON.stringify(json).includes("배송"));
  await p.click('[data-check="empty"]');
  await p.click(".auditJump");
  assert.equal(await p.innerText("#index"), "1032 / 1033");
  await p.click("#next");
  assert.match(await p.innerText("#out"), /배송, "수정"/);
  assert.deepEqual(errors, []);
  console.log(
    "Recovered a formula-like output past 1,030 duplicate rows and rechecked the saved report after a quoted edit.",
  );
} finally {
  await browser.close();
}
