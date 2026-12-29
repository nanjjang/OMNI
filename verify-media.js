import { unzipSync, strFromU8 } from "fflate";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("work", { recursive: true });
const python = (mode) =>
  execFileSync("python", ["test/media.py", mode], { stdio: "inherit" });
python("prepare");
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);
  await p.goto(pathToFileURL("dist/index.html").href);
  await p
    .locator("#file")
    .evaluate((el) => el.addEventListener("click", (e) => e.preventDefault()));
  await p.click("#open");
  await p.setInputFiles("#file", "work/source.xlsx");
  await p.waitForSelector("#fields button");
  await p.waitForFunction(() =>
    document.getElementById("book").textContent.includes("Catalog"),
  );
  await p.fill("#rule", "{{ID}} — {{City}}");
  await p.click("#settings");
  await p.click("#all");
  await p.selectOption("#format", "json");
  assert.equal(JSON.parse(await p.innerText("#out"))[1].Result, "004 — 서울");
  const save = async (id, path) => {
    const d = p.waitForEvent("download");
    await p.click(id);
    await (await d).saveAs(path);
  };
  await save("#excel", "work/export.xlsx");
  await p.click("#image");
  await p.fill("#limit", "95");
  await p.setInputFiles("#pick", "test/compression-source.png");
  await save("#getPhoto", "work/out.webp");
  await p.click("#close");
  await p.click("#compare");
  await p.setInputFiles("#rightFile", {
    name: "other.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("ID,City,Zone\n004,서울,B\n001,Oslo,A"),
  });
  await p
    .getByText("2 matched · 1 changed · 0 source only · 0 incoming")
    .waitFor();
  await save("#mergeBook", "work/joined.xlsx");
  await p.keyboard.press("Escape");

  await p.click("#batchOpen");
  await p.setInputFiles("#batchFiles", [
    "work/source.xlsx",
    "work/source.xlsx",
  ]);
  await p.selectOption("#batchFormat", "json");
  await p.check("#applyRecipe");
  await save("#runBatch", "work/tables.zip");
  const archive = unzipSync(readFileSync("work/tables.zip"));
  for (const file of ["001-source.json", "002-source.json"]) {
    const records = JSON.parse(strFromU8(archive[file]));
    assert.equal(records[1].Result, "004 — 서울");
    assert.equal(records[0].Note, "A & B <C>");
  }
  assert.deepEqual(JSON.parse(strFromU8(archive["report.json"]))[0].route, [
    "xlsx",
    "rows",
    "projected",
    "output.json",
  ]);
  await p.click("#batchClose");
  // A cover with formulas and a hidden sheet must not contaminate the
  // requested worksheet. A missing tab must never fall back to another one.
  await p.click("#open");
  await p.setInputFiles("#file", "work/multiple.xlsx");
  await p.waitForSelector("#sheets[open]");
  assert.ok(!(await p.innerText("#worksheetList")).includes("Hidden data"));
  await p
    .locator("#worksheetList button")
    .filter({ hasText: "Overview" })
    .click();
  assert.match(await p.innerText("#sheetProblem"), /Formula detected/);
  await p
    .locator("#worksheetList button")
    .filter({ hasText: "배송 12월" })
    .click();
  await p.waitForFunction(() =>
    document.querySelector("#book").textContent.includes("배송 12월"),
  );
  assert.equal(JSON.parse(await p.innerText("#out"))[0].Result, "00042 — 인천");
  await save("#excel", "work/named.xlsx");
  await p.click("#compare");
  await p.setInputFiles("#rightFile", "work/multiple.xlsx");
  await p
    .locator("#worksheetList button")
    .filter({ hasText: "배송 12월" })
    .click();
  await p
    .getByText("2 matched · 0 changed · 0 source only · 0 incoming")
    .waitFor();
  await p.keyboard.press("Escape");
  await p.click("#batchOpen");
  await p.setInputFiles("#batchFiles", [
    "work/multiple.xlsx",
    "work/multiple.xlsx",
  ]);
  await p.selectOption("#batchFormat", "json");
  await p.fill("#batchSheet", "missing");
  await p.click("#runBatch");
  await p.getByText(/Visible worksheet not found/).waitFor();
  await p.fill("#batchSheet", "배송 12월");
  await save("#runBatch", "work/named.zip");
  const named = unzipSync(readFileSync("work/named.zip"));
  assert.equal(
    JSON.parse(strFromU8(named["002-multiple.json"]))[1].ID,
    "00074",
  );
  assert.deepEqual(
    JSON.parse(strFromU8(named["report.json"])).map((r) => r.sheet),
    ["배송 12월", "배송 12월"],
  );
  await p.click("#batchClose");
  await p.setViewportSize({ width: 375, height: 800 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Horizontal overflow on mobile",
  );

  python("verify");
} finally {
  await browser.close();
}
