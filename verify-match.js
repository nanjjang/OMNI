// A perfectly valid output can silently name the wrong city if an imported
// header is ambiguous. Check both the choice and the replay on a fresh table.
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
const browser = await chromium.launch();
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
mkdirSync("work", { recursive: true });
try {
  const ctx = await browser.newContext({
    viewport: { width: 1320, height: 874 },
    locale: "en-US",
  });
  ctx.setDefaultTimeout(6000);
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const p = await ctx.newPage();
  await p.goto(base + "#match");
  await p.click('#available [data-name="Delivery City"]');
  assert.match(
    await p.innerText("#matchSamples"),
    /01842 \/ Noah → Berlin \(1231\)/,
  );
  await p.screenshot({ path: "work/match.png" });
  await p.click("#matchApply");
  assert.match(await p.innerText("#out"), /00005 \/ Jen → Accra \(036\)/);
  await p.click("#undo");
  assert.ok(await p.isDisabled("#download"));
  await p.click("#redo");
  await p.click("#rawView");
  const input =
    "order_id,Full_Name,City,Delivery City,Code\n00016,Lisa Han,LEAK-CHECK-843,Kyoto,JP-003-NEW";
  await p.fill("#raw", input);
  await p.fill(
    "#rule",
    "City {{order_id}} · {{Delivery City|lower}} ({{Code|part:2:-}})",
  );
  await p.click("#pack");
  await p.click("#shareLink");
  const { hash } = new URL(await p.inputValue("#manualLink"));
  const other = await ctx.newPage();
  await other.setViewportSize({ width: 375, height: 740 });
  await other.goto(base + hash);
  await other.click("#lang");
  await other.click("#night");
  const translated =
    "ORDER ID,delivery_city,Delivery-City,상품 코드\n00006,LEAK-CHECK-332,Oslo,KR-001-NEW\n00534,Jeju,Paris,FR-08133-X";
  await other.fill("#raw", translated);
  assert.ok(await other.isDisabled("#download"));
  await other.click("#out button");
  // Both normalized city names match. The app must leave the choice open.
  assert.equal(await other.innerText("#matchProgress"), "1 / 3");
  assert.ok(await other.isDisabled("#matchApply"));
  await other.fill("#matchSearch", "Paris");
  await other.press("#matchSearch", "Enter");
  assert.equal(await other.innerText("#matchProgress"), "2 / 3");
  assert.ok(await other.isDisabled('#available [data-name="Delivery-City"]'));
  await other.click('#available [data-name="상품 코드"]');
  assert.ok(
    await other
      .locator("#matchDialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  const axe = await new AxeBuilder({ page: other })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  await other.click("#matchApply");
  assert.equal(await other.inputValue("#raw"), translated);
  assert.equal(
    await other.innerText("#out"),
    "City 00006 · oslo (001)\nCity 00534 · paris (08133)",
  );
  assert.deepEqual(await other.locator("#schema span").allTextContents(), [
    "ORDER ID",
    "Delivery-City",
    "상품 코드",
  ]);
  await other.click("#toggleTool");
  await other.click("#pack");
  const event = other.waitForEvent("download");
  await other.click("#confirm");
  const file = "work/Matched-tool.html";
  await (await event).saveAs(file);
  assert.ok(!/LEAK-CHECK-(843|332)/.test(readFileSync(file, "utf8")));
  const again = await ctx.newPage();
  await ctx.setOffline(true);
  await again.goto(pathToFileURL(file).href);
  await again.fill(
    "#raw",
    "상품 코드,Delivery-City,ORDER ID\nFR-085-CE,Paris,0021",
  );
  assert.equal(await again.innerText("#out"), "City 0021 · paris (085)");
  await other.click("#toggleTool");
  other.once("dialog", (dialog) => dialog.accept());
  await other.click("#restoreNames");
  assert.ok(await other.isDisabled("#download"));
  assert.equal(await other.inputValue("#raw"), translated);
  await other.fill("#raw", input);
  assert.equal(await other.innerText("#out"), "City 00016 · kyoto (003)");
  assert.deepEqual(errors, []);
  console.log(
    "Ambiguous headers stayed unbound, columns stayed distinct. Replayed changed names, fixed text, case and code extraction offline, then restored the original tool.",
  );
} finally {
  await browser.close();
}
