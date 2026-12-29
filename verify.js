import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(process.argv[2] || pathToFileURL("dist/index.html").href);
  await p.fill(
    "#raw",
    "Name,ID,Notes\nJane Park,003,PRIVATE-INPUT-712\nLisa Lee,012,private",
  );
  await p.fill("#example", "Hello Jane (003)");
  assert.equal(await p.innerText("#out"), "Hello Jane (003)\nHello Lisa (012)");
  await p.click("#pack");
  const d = p.waitForEvent("download");
  await p.click("#confirm");
  await (await d).saveAs("work/tool.html");
  assert.ok(
    !readFileSync("work/tool.html", "utf8").includes("PRIVATE-INPUT-712"),
  );
  await p.context().setOffline(true);
  await p.goto(pathToFileURL("work/tool.html").href);
  await p.fill("#raw", "ID,Name\n007,Mel Kim");
  assert.equal(await p.innerText("#out"), "Hello Mel (007)");
  await p.fill("#rule", "{{ID}} / {{Name|upper}}");
  assert.equal(await p.innerText("#out"), "007 / MEL KIM");
  assert.deepEqual(errors, []);
  console.log(
    "Verified inference, private row exclusion and offline HTML replay with reordered headers.",
  );
} finally {
  await browser.close();
}
