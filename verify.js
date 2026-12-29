import { spawnSync } from "node:child_process";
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
  await p.click("#rawView");
  await p.fill(
    "#raw",
    "Name,ID,Notes\nJane Park,003,PRIVATE-INPUT-712\nLisa Lee,012,private",
  );
  await p.fill("#example", "Hello Jane (003)");
  assert.equal(await p.innerText("#out"), "Hello Jane (003)\nHello Lisa (012)");
  await p.click("#pack");
  const serverFile = p.waitForEvent("download");
  await p.click("#nodeTool");
  await (await serverFile).saveAs("work/omni-tool.mjs");
  const file = readFileSync("work/omni-tool.mjs", "utf8");
  assert.ok(!file.includes("PRIVATE-INPUT-712"));
  const run = spawnSync(process.execPath, ["work/omni-tool.mjs", "json"], {
    input: "ID,Name\n007,Mel Kim",
    encoding: "utf8",
    timeout: 5000,
  });
  assert.equal(run.status, 0, run.stderr.slice(-500));
  assert.deepEqual(JSON.parse(run.stdout), [{ Result: "Hello Mel (007)" }]);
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
  await p.click("#toggleTool");
  await p.fill("#rule", "{{ID}} / {{Name|upper}}");
  assert.equal(await p.innerText("#out"), "007 / MEL KIM");
  await p.click("#reset");
  await p.click("#undo");
  assert.equal(await p.innerText("#out"), "007 / MEL KIM");
  await p.click("#redo");
  await p.fill("#raw", "from,to\nNY,NY\nFL,FL\nLA,TX\nPDX,SF");
  await p.fill("#example", "To NY");
  assert.equal(await p.isDisabled("#download"), true);
  const to = p.locator('#choices [data-key="to"]');
  assert.match(await to.innerText(), /TX/);
  await to.click();
  assert.equal(await p.innerText("#out"), "To NY\nTo FL\nTo TX\nTo SF");
  await p.click("#undo");
  assert.ok(await p.isDisabled("#download"));
  await p.click("#pin");
  assert.equal(
    await p.innerText("#index"),
    "3 / 4",
    "Pin should skip the indistinguishable row.",
  );
  await p.fill("#example", "To TX");
  assert.equal(await p.innerText("#out"), "To NY\nTo FL\nTo TX\nTo SF");
  await p.click("#reset");
  const selection = p.waitForEvent("filechooser");
  await p.click("#open");
  await (
    await selection
  ).setFiles({
    name: "bulk.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "id,city\n" +
        Array.from({ length: 10001 }, (_, i) => i + ",City " + i).join("\n"),
    ),
  });
  await p.getByText("10001 records", { exact: true }).waitFor();
  await p.fill("#rule", "{{city|upper}}");
  await p.fill("#find", "City 10000");
  await p.press("#find", "Enter");
  await p.waitForFunction(() =>
    document.getElementById("index").textContent.startsWith("10001 /"),
  );
  assert.match(await p.innerText("#out"), /CITY 10000/);
  await p.click("#inspect");
  await p.waitForSelector("#audit[open]");
  assert.match(
    await p.innerText("#auditNote"),
    /10001 records.*Unused fields: id/,
  );
  await p.click("#auditClose");
  const all = p.waitForEvent("download");
  await p.click("#download");
  const content = readFileSync(await (await all).path(), "utf8");
  assert.equal(content.split("\n").length, 10001);
  assert.ok(content.endsWith("CITY 10000"));
  assert.deepEqual(errors, []);
  console.log(
    "Verified inference, private row exclusion and offline HTML replay with reordered headers.",
  );
} finally {
  await browser.close();
}
