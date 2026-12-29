// Prevent a plausible but incorrect substring from surviving the trip through
// the editor, an offline mini app and the dependency-free Node export.
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { pathToFileURL } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const browser = await chromium.launch();
mkdirSync("work", { recursive: true });
try {
  const ctx = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1340, height: 818 },
  });
  ctx.setDefaultTimeout(7000);
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const p = await ctx.newPage();
  await p.goto(base + "#pieces");
  await p.evaluate(() => document.fonts.ready);
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  await p.screenshot({ path: "work/pieces.png" });
  assert.deepEqual(await p.locator("#pieceChoices code").allTextContents(), [
    "816",
    "ICE",
    "816",
    "816-",
  ]);
  await p.locator('#pieceChoices input[value="part:-2:-"]').check();
  await p.selectOption("#piecePost", "lower");
  assert.match(await p.innerText("#pieceList"), /ice/);
  await p.click("#pieceApply");
  assert.equal(await p.innerText("#out"), "0042\n10527\nice\n03064\n225");
  await p.click("#undo");
  assert.match(await p.innerText("#out"), /JP-10527-WHITE/);
  await p.click("#redo");
  await p.click("#pieceOpen");
  // Make a manual selection, moving from the ID to the color.
  await p.locator("#pieceText").evaluate((el) => {
    el.focus();
    el.setSelectionRange(8, 12);
  });
  await p.locator('#pieceChoices input[value="part:-1:-"]').waitFor();
  await p.selectOption("#piecePost", "lower");
  await p.click("#pieceApply");
  assert.equal(
    await p.innerText("#out"),
    "0042\tnavy\n10527\twhite\nice\txl\n03064\tink\n225\toak",
  );
  await p.click("#undo");
  await p.click("#pieceOpen");
  await p.selectOption("#pieceMode", "rule");
  await p.click("#pieceApply");
  assert.equal(await p.innerText("#out"), "0042\n10527\n816\n03064\n225");
  await p.click("#rawView");
  await p.fill(
    "#raw",
    "SKU,Note\nUS-0536-CE,PRIVATE-EXAMPLE-61\nCA-00193-JS,Secret",
  );
  await p.click("#pack");
  await p.fill("#toolTitle", "SKU · Item code");
  await p.click("#shareLink");
  const { hash } = new URL(await p.inputValue("#manualLink"));
  const fresh = "Item,SKU\nCedar,서울-00038-AB\nOak,FR-21-A-B";
  const download = async (id, path) => {
    const event = p.waitForEvent("download");
    await p.click(id);
    await (await event).saveAs(path);
    assert.ok(!readFileSync(path, "utf8").includes("PRIVATE-EXAMPLE-61"));
  };
  await download("#confirm", "work/SKU-Code.html");
  await p.click("#pack");
  await download("#nodeTool", "work/SKU-Code.mjs");
  const raw = execFileSync(process.execPath, ["work/SKU-Code.mjs", "json"], {
    input: fresh,
    encoding: "utf8",
    timeout: 5000,
  });
  assert.deepEqual(JSON.parse(raw), [{ Code: "00038" }, { Code: "21" }]);
  const recipient = await ctx.newPage();
  for (const link of [base + hash, pathToFileURL("work/SKU-Code.html").href]) {
    if (link.startsWith("file:")) await ctx.setOffline(true);
    await recipient.goto(link);
    await recipient.fill("#raw", fresh);
    assert.equal(await recipient.innerText("#out"), "00038\n21");
  }
  // A missing part beyond both the preview and first row group must stop
  // downloads, and identify the actual record in both languages.
  const batch =
    "SKU,Item\n" +
    "GB-032-XL,Ice\n".repeat(2148) +
    "oops,Report\nGB-102-HT,Test";
  let downloads = 0;
  recipient.on("download", () => downloads++);
  await recipient.fill("#raw", batch);
  await recipient.click("#download");
  await recipient.locator("#out.error").waitFor();
  assert.match(await recipient.innerText("#out"), /2149.*SKU/);
  assert.equal(downloads, 0);
  await recipient.click("#out.error button");
  assert.equal(
    await recipient.locator("#recordFields textarea").first().inputValue(),
    "oops",
  );
  await recipient.locator("#recordFields textarea").first().fill("GB-0765-XX");
  await recipient.click("#recordSave");
  assert.match(await recipient.innerText("#out"), /0765/);
  await p.setViewportSize({ width: 360, height: 760 });
  await p.click("#lang");
  await p.click("#night");
  await p.fill("#raw", batch);
  await p.click("#pieceOpen");
  assert.ok(
    await p
      .locator("#pieceDialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await p.click("#pieceApply");
  await p.waitForSelector("#pieceView");
  assert.match(await p.innerText("#pieceFeedback"), /2149행.*SKU/);
  await p.click("#pieceView");
  assert.equal(await p.innerText("#index"), "2149 / 2150");
  await p.click("#editRow");
  await p.locator("#recordFields textarea").first().fill("GB-0001-X");
  await p.click("#recordSave");
  await p.click("#pieceOpen");
  await p.selectOption("#pieceMode", "rule");
  await p.click("#pieceApply");
  const retry = p.waitForEvent("download");
  await p.click("#download");
  assert.deepEqual(
    readFileSync(await (await retry).path(), "utf8")
      .split("\n")
      .slice(-2),
    ["0001", "102"],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Verified variable-width IDs, preview alternatives, undo, manual range selection, new headers, CLI and HTML replay. Fault at record 2149 prevented download and was corrected on mobile.",
  );
} finally {
  await browser.close();
}
