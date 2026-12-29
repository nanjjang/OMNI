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
  await p.setInputFiles("#pick", "docs/preview.png");
  await save("#getPhoto", "work/out.webp");
  python("verify");
} finally {
  await browser.close();
}
