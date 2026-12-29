// Protect the user's original formatting and adjacent worksheets. A late
// conflict, stale preview or missing physical cell must never shift a write.
import { chromium, webkit, firefox } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { workbook } from "./xlsx.js";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const folder = "work/copies-" + engine.name();
mkdirSync(folder, { recursive: true });
execFileSync("python", ["test/media.py", "prepare"]);
const browser = await engine.launch();

// An ordinary writer omits empty rows and empty cells. Use a fresh synthetic
// package to exercise this layout, filters and unsupported relationships.
function sparse(extra = "", option = "") {
  const parts = unzipSync(
    workbook({
      keys: ["ID", "Label", "City"],
      rows: [
        ["001", "=001 & <A>", "A"],
        ["", "", ""],
        ["", "", ""],
        ["003", "", "C"],
      ],
    }),
  );
  const path = "xl/worksheets/sheet1.xml";
  parts[path] = strToU8(
    strFromU8(parts[path])
      .replace(/<row r="[34]">.*?<\/row>/g, "")
      .replace(/<c r="B5".*?<\/c>/, "")
      .replace("</worksheet>", extra + "</worksheet>"),
  );
  if (option === "hidden")
    parts[path] = strToU8(
      strFromU8(parts[path]).replace('<row r="5">', '<row r="5" hidden="1">'),
    );
  if (option === "link") {
    const rels = "xl/_rels/workbook.xml.rels";
    parts[rels] = strToU8(
      strFromU8(parts[rels]).replace(
        "</Relationships>",
        '<Relationship Id="rLink" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.org/" TargetMode="External"/></Relationships>',
      ),
    );
  }
  return {
    name: "Example.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(zipSync(parts)),
  };
}
try {
  const ctx = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  ctx.setDefaultTimeout(8500);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", async (d) => {
    errors.push(d.message());
    await d.dismiss();
  });
  const open = async (file, name) => {
    await p.goto(base);
    await p.reload();
    await p
      .locator("#file")
      .evaluate((el) =>
        el.addEventListener("click", (e) => e.preventDefault()),
      );
    await p.click("#open");
    await p.setInputFiles("#file", file);
    if (name)
      await p
        .locator("#worksheetList button")
        .filter({ hasText: name })
        .click();
    await p.waitForSelector("#copyBook:enabled");
  };
  async function save(id, path) {
    const event = p.waitForEvent("download");
    await p.click(id);
    const download = await event;
    await download.saveAs(folder + "/" + path + ".xlsx");
  }
  // Start with the real uploader and infer from the four original labels.
  await open("examples/OMNI-Dispatch.xlsx", "Dispatch");
  await p.click("#teachOpen");
  await p.click("#teachApply:enabled");
  await p.click("#copyBook");
  await p.locator("#wbGrid").getByText("#018 / PORTO").waitFor();
  assert.ok(await p.isDisabled("#wbSave"));
  await p.check("#wbConsent");
  await p.evaluate(() => document.fonts.ready);
  if (engine === chromium) {
    const audit = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
    );
    await p.locator("#copyDialog").screenshot({ path: "work/workbook.png" });
  }
  await p.click("#wbNext");
  assert.deepEqual(
    await p.locator("#wbGrid tbody tr:last-child td").allTextContents(),
    ["E13", "0603", "#70000 / KYOTO"],
  );
  // Changing the selection must immediately invalidate the approved blob.
  await p.selectOption("#wbFrom", "1");
  await p.locator("#wbIssue").filter({ hasText: "E2" }).waitFor();
  assert.ok(await p.isDisabled("#wbSave"));
  await p.selectOption("#wbFrom", "4");
  await save("#wbSave:enabled", "filled");
  await p.click("#copyBook");
  assert.equal(await p.isChecked("#wbConsent"), false);
  await p.click("#wbAdd");
  await p.check("#wbConsent");
  await p.fill("#wbNew", "disPATCH");
  await p.locator("#wbIssue").filter({ hasText: "already in use" }).waitFor();
  assert.ok(await p.isDisabled("#wbSave"));
  await p.fill("#wbNew", "결과 & notes");
  await save("#wbSave:enabled", "added");
  await p.click("#rawView");
  await p.fill("#raw", "Name,City\nNina,Berlin");
  assert.ok(await p.isHidden("#copyBook"));
  await open(folder + "/added.xlsx", "결과 & notes");
  assert.match(await p.inputValue("#raw"), /#0004 \/ 부산/);
  await p.click("#editRow");
  await p.locator("#recordFields textarea").first().fill("88");
  await p.click("#recordSave");
  assert.ok(await p.isHidden("#copyBook"));

  // Lookup is by physical address. Preserve equal signs as text and never
  // silently edit a merged range or a row hidden by a filter.
  await open(sparse());
  await p.fill("#rule", "={{ID}} & <{{City}}>");
  await p.click("#copyBook");
  await p.click("#wbFill");
  await p.locator("#wbGrid").getByText("B5").waitFor();
  await p.check("#wbConsent");
  await save("#wbSave:enabled", "sparse");
  await open(
    sparse('<mergeCells count="1"><mergeCell ref="B5:C5"/></mergeCells>'),
  );
  await p.fill("#rule", "={{ID}} & <{{City}}>");
  await p.click("#copyBook");
  await p.click("#wbFill");
  await p.locator("#wbIssue").filter({ hasText: "merged" }).waitFor();
  await p.check("#wbConsent");
  assert.ok(await p.isDisabled("#wbSave"));
  await p.keyboard.press("Escape");

  await open(sparse("", "hidden"));
  await p.fill("#rule", "={{ID}} & <{{City}}>");
  await p.click("#copyBook");
  await p.click("#wbFill");
  await p.locator("#wbIssue").filter({ hasText: "hidden row" }).waitFor();
  await p.check("#wbConsent");
  assert.ok(await p.isDisabled("#wbSave"));
  await p.keyboard.press("Escape");
  await open(sparse("", "link"));
  await p.click("#copyBook");
  await p.locator("#wbIssue").filter({ hasText: "external links" }).waitFor();
  await p.check("#wbConsent");
  assert.ok(await p.isDisabled("#wbSave"));
  await p.keyboard.press("Escape");
  await open("work/multiple.xlsx", "배송 12월");
  await p.click("#copyBook");
  await p.locator("#wbNotice").filter({ hasText: "1 hidden" }).waitFor();
  assert.doesNotMatch(await p.innerText("#wbSheets"), /Hidden data/);
  await p.locator("#wbFormula").waitFor();
  await p.click("#wbFill");
  await p.locator("#wbIssue").filter({ hasText: "formulas" }).waitFor();
  await p.click("#wbAdd");
  await p.check("#wbConsent");
  await save("#wbSave:enabled", "mixed");
  await save("#excel", "clean");
  assert.ok(
    !Object.values(unzipSync(readFileSync(folder + "/clean.xlsx"))).some((s) =>
      strFromU8(s).includes("OMIT-ME"),
    ),
  );

  // The one-click example must run offline on a narrow Korean display.
  const phone = await browser.newPage({
    viewport: { width: 360, height: 780 },
    locale: "ko-KR",
    colorScheme: "dark",
  });
  phone.setDefaultTimeout(8000);
  await phone.goto(base + "#dispatch");
  await phone.locator("#wbGrid").getByText("#018 / PORTO").waitFor();
  assert.match(await phone.innerText("#wbSummary"), /빈칸 8개.*4개/);
  assert.equal(
    await phone
      .locator("#copyDialog")
      .evaluate((d) => d.scrollWidth - d.clientWidth),
    0,
  );
  if (engine === chromium)
    await phone.screenshot({ path: "work/workbook-ko.png" });
  await phone.click("#wbNext");
  await phone.locator("#wbGrid").getByText("#0004 / 부산").waitFor();
  assert.deepEqual(errors, []);
  execFileSync("python", ["test/workbook.py", engine.name()], {
    stdio: "inherit",
  });
} finally {
  await browser.close();
}
