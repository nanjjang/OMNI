import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

// A large file used to block the UI until the workbook was already saved.
// Cancel after processing begins, retry, and read the actual saved workbook
// with an independent spreadsheet implementation.
const count = 120003;
const data = [
  "Order,City,Note",
  ...Array.from({ length: count }, (_, i) =>
    [
      String(i).padStart(7, "0"),
      i % 2 ? "서울" : "부산",
      i === 1024 ? '"line 1\nline 2"' : i === count - 1 ? "=4+7" : "Book " + i,
    ].join(","),
  ),
].join("\n");
mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 1440, height: 920 },
  });
  page.setDefaultTimeout(20000);
  const downloads = [],
    errors = [];
  page.on("download", (d) => downloads.push(d));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL("dist/index.html").href);
  const choose = page.waitForEvent("filechooser");
  await page.click("#open");
  await (
    await choose
  ).setFiles({
    name: "labels.csv",
    buffer: Buffer.from(data),
    mimeType: "text/csv",
  });
  await page.getByText(count + " records", { exact: true }).waitFor();
  await page.fill("#rule", "{{Order}} → {{City}}");
  await page.click("#settings");
  await page.click("#all");
  // The Enter that starts search must not also activate Cancel on focus.
  await page.fill("#find", "=4+7");
  await page.press("#find", "Enter");
  await page.waitForFunction(
    (n) => document.getElementById("index").textContent.startsWith(n + " /"),
    count,
  );
  await page.click("#expand");
  assert.match(await page.innerText("#full tr.selected"), /0120002 → 부산/);
  await page.keyboard.press("Escape");
  await page.click("#excel");
  await page.waitForFunction(() => {
    const m = document.getElementById("jobMeter");
    return (
      document.getElementById("job").open && m.value > 0 && m.value < m.max
    );
  });
  await page.keyboard.press("Escape");
  await page.waitForSelector("#job[open]", { state: "detached" });
  assert.equal(downloads.length, 0, "Cancelled workbook was published");
  assert.ok((await page.innerText("#index")).startsWith(count + " /"));
  const done = page.waitForEvent("download");
  await page.click("#excel");
  await (await done).saveAs("work/large-export.xlsx");
  assert.equal(downloads.length, 1);
  assert.deepEqual(errors, []);
  execFileSync("python", ["test/large.py", String(count)], {
    stdio: "inherit",
  });
} finally {
  await browser.close();
}
