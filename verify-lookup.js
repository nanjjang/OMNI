// A directory is allowed to serve many orders, but the opposite mapping can
// assign the wrong time. Exercise actual workbooks, partial matches, a
// two-key correction, and privacy across the saved HTML and CLI.
import { chromium, firefox, webkit } from "playwright";
import { read } from "./engine.js";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const folder = "work/lookup-" + engine.name() + "/";
mkdirSync(folder, { recursive: true });
const browser = await engine.launch();
const errors = [];
async function page(
  locale = "en-US",
  width = 1440,
  height = 965,
  theme = "light",
) {
  const ctx = await browser.newContext({
    locale,
    colorScheme: theme,
    reducedMotion: "reduce",
    viewport: { width, height },
  });
  ctx.setDefaultTimeout(9000);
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
  const a = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    a.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
}
async function save(p, id, name) {
  const event = p.waitForEvent("download");
  await p.click(id);
  await (await event).saveAs(folder + name);
}
async function pasteReference(p, csv) {
  await p.fill("#joinPaste", csv);
  await p.click("#joinRead");
}
try {
  const demo = await page();
  await demo.goto(base + "#pickup");
  await demo.waitForSelector("#joinApply:enabled");
  await demo.evaluate(() => document.fonts.ready);
  await audit(demo);
  if (engine === chromium) await demo.screenshot({ path: "work/pickup.png" });
  await demo.click("#joinNext");
  await demo.locator("#joinNext").press("Enter");
  assert.match(await demo.innerText("#joinRows"), /0460/);
  await demo.click("#joinApply");
  assert.match(
    await demo.innerText("#out"),
    /0460,#0004 \/ 부산,09:00 to 10:00,"North hall, first floor"/,
  );
  await demo.click("#copyBook");
  assert.equal(await demo.getAttribute("#wbAdd", "aria-pressed"), "true");
  assert.deepEqual(await demo.locator("#wbTo option").allTextContents(), [
    "A · Order",
    "B · SKU",
    "C · City",
    "D · Units",
    "E · Label",
    "F · Desk",
  ]);
  await demo.fill("#wbNew", "Pickup labels");
  await demo.check("#wbConsent");
  await save(demo, "#wbSave:enabled", "pickup.xlsx");
  execFileSync(
    process.platform === "win32" ? "python" : "python3",
    ["test/pickup.py", folder + "pickup.xlsx"],
    { stdio: "inherit" },
  );
  await demo.click("#undo");
  assert.doesNotMatch(await demo.innerText("#out"), /North hall/);
  await demo.click("#redo");
  assert.match(await demo.innerText("#out"), /North hall/);
  await demo.click("#pack");
  await demo.fill("#toolTitle", "Pickup labels");
  await save(demo, "#confirm", "pickup.html");
  await demo.context().close();

  const p = await page();
  await p.goto(base);
  await p.click("#rawView");
  await p.fill(
    "#raw",
    "Order,Desk,Day,Owner,Notes\n0002,A,Sat,Mo,PRIVATE-536\n0003,A,Sun,Ji,PRIVATE-221\n0007,=X,Sun,Yi,PRIVATE-992",
  );
  await p.fill("#rule", "{{Order}}");
  await p.click("#joinOpen");
  await pasteReference(
    p,
    "Counter,Day,Owner\nA,Sun,PRIVATE-SUN\nA,Sat,PRIVATE-SAT\nB,Sun,PRIVATE-OTHER",
  );
  const left = p.locator('#joinKeys [data-side="left"]');
  const right = p.locator('#joinKeys [data-side="right"]');
  await left.first().selectOption("Desk");
  await right.first().selectOption("Counter");
  await p.check('#joinFields input[value="Owner"]');
  await p.locator("#joinProblem").filter({ hasText: "1 and 2" }).waitFor();
  assert.ok(await p.isDisabled("#joinApply"));
  const fix = p.locator("#joinRepair button").filter({ hasText: "Add Day" });
  await fix.waitFor();
  assert.match(await fix.innerText(), /2 of 3 match/);
  if (engine === chromium) await p.screenshot({ path: "work/link-repair.png" });
  await fix.press("Enter");
  await p.locator("#joinProblem").filter({ hasText: "row 3" }).waitFor();
  await p.click("#joinIssues");
  assert.match(await p.innerText("#joinRows"), /0007/);
  assert.doesNotMatch(await p.innerText("#joinRows"), /0002|PRIVATE-SUN/);
  await save(p, "#joinMissCSV", "missing.csv");
  const repair = read(readFileSync(folder + "missing.csv", "utf8"));
  assert.deepEqual(repair.keys, ["Source row", "Desk", "Day"]);
  assert.deepEqual(repair.rows, [["3", "'=X", "Sun"]]);
  await p.check("#joinAllow");
  await p.waitForSelector("#joinApply:enabled");
  const alias = p.getByRole("textbox", { name: "New name for Owner" });
  await alias.fill("Owner");
  await p
    .locator("#joinProblem")
    .filter({ hasText: "already contains" })
    .waitFor();
  assert.ok(await p.isDisabled("#joinApply"));
  await alias.fill("Coordinator");
  await p.uncheck("#joinAppend");
  await p.click("#joinApply:enabled");
  await p.fill("#rule", "{{Order}} / {{Owner}} → [{{Coordinator}}]");
  assert.equal(
    await p.innerText("#out"),
    "0002 / Mo → [PRIVATE-SAT]\n0003 / Ji → [PRIVATE-SUN]\n0007 / Yi → []",
  );
  await p.click("#editRow");
  await p.locator("#recordFields textarea").nth(2).fill("Sun");
  await p.click("#recordSave");
  assert.match(await p.innerText("#out"), /^0002 \/ Mo → \[PRIVATE-SUN\]/);
  await p.click("#pack");
  await p.fill("#toolTitle", "Roster");
  await p.click("#shareLink");
  const url = await p.inputValue("#manualLink");
  const json = JSON.parse(await p.innerText("#review"));
  assert.ok(!JSON.stringify(json).includes("PRIVATE-"));
  await save(p, "#confirm", "roster.html");
  await p.click("#pack");
  await save(p, "#nodeTool", "roster.mjs");
  for (const name of ["roster.html", "roster.mjs"])
    assert.ok(
      !readFileSync(folder + name, "utf8").includes("PRIVATE-"),
      "Shared " + name + " contains a source cell",
    );
  const source = "Owner,Order,Day,Desk\nAna,091,Mon,Q\nRay,092,Tue,Q";
  const next = "Owner,Counter,Day\nNora,Q,Tue\nPilar,Q,Mon";
  const expected = "091 / Ana → [Pilar]\n092 / Ray → [Nora]";
  writeFileSync(folder + "directory.csv", next);
  assert.equal(
    execFileSync(
      process.execPath,
      [folder + "roster.mjs", "--reference", folder + "directory.csv", "txt"],
      { input: source, encoding: "utf8" },
    ),
    expected,
  );
  await p.context().close();

  for (const target of [
    pathToFileURL(folder + "roster.html").href,
    base + new URL(url).hash,
  ]) {
    const helper = await page("en-US", 1024, 810);
    if (target.startsWith("file:")) await helper.context().setOffline(true);
    await helper.goto(target);
    assert.doesNotMatch(await helper.innerText("#schema"), /Coordinator/);
    await helper.fill("#raw", source);
    assert.ok(await helper.isDisabled("#download"));
    await helper.click("#joinEdit");
    await helper.setInputFiles("#joinFile", folder + "directory.csv");
    await helper.waitForSelector("#joinApply:enabled");
    assert.ok(await helper.locator("#joinKeys select").first().isDisabled());
    await helper.click("#joinApply");
    assert.equal(await helper.innerText("#out"), expected);
    await helper.click("#clearSource");
    await helper.fill("#raw", source);
    assert.ok(await helper.isDisabled("#download"));
    assert.doesNotMatch(await helper.innerText("#out"), /Pilar|Nora/);
    await helper.context().close();
  }
  const mobile = await page("ko-KR", 375, 812, "dark");
  await mobile.goto(base);
  const pick = mobile.waitForEvent("filechooser");
  await mobile.click("#open");
  await (await pick).setFiles("examples/OMNI-Dispatch.xlsx");
  await mobile
    .locator("#worksheetList button")
    .filter({ hasText: "Dispatch" })
    .click();
  await mobile.click("#joinOpen");
  await mobile
    .locator("#joinSheets button")
    .filter({ hasText: "Pickup" })
    .click();
  await mobile.check('#joinFields input[value="Pickup time"]');
  await mobile.check('#joinFields input[value="Collection point"]');
  await mobile.uncheck('#joinFields input[value="Route"]');
  await mobile.waitForSelector("#joinApply:enabled");
  await audit(mobile);
  if (engine === chromium)
    await mobile.screenshot({ path: "work/pickup-ko.png" });
  await mobile.setViewportSize({ width: 320, height: 690 });
  assert.ok(
    await mobile
      .locator("#joinDialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await mobile.locator("#joinApply").press("Enter");
  assert.match(await mobile.innerText("#out"), /09:00 to 10:00/);
  assert.doesNotMatch(await mobile.innerText("#out"), /Asia and Oceania/);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "Verified actual cross-sheet matching, a duplicate resolved by two keys, explicit unmatched rows, recalculated edits, private data exclusion and fresh offline, link and Node replay.",
  );
} finally {
  await browser.close();
}
