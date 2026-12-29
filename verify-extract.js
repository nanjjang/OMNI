// The browser, exported tool, CLI and ZIP must agree on fresh data. A
// malformed line must not turn into a plausible-looking partial export.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { unzipSync, strFromU8 } from "fflate";
import assert from "node:assert/strict";
mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
const p = await browser.newPage({ locale: "en-US" });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(6000);
const save = async (id, path) => {
  const d = p.waitForEvent("download");
  await p.click(id);
  await (await d).saveAs(path);
  assert.ok(
    !readFileSync(path, "utf8").includes("PRIVATE-942"),
    "Marked input leaked to " + path,
  );
};
const next = "Order=00318 | City=New York\n\nOrder=007 | City=서울";
const expected = [{ Result: "00318 / New York" }, { Result: "007 / 서울" }];
try {
  const home = pathToFileURL("dist/index.html").href;
  await p.goto(home);
  await p.click("#extract");
  await p.fill(
    "#lines",
    "Order=001 | City=PRIVATE-942\nOrder=002 | City=Taipei",
  );
  await p.click("#useRows");
  await p.fill("#example", "001 / PRIVATE-942");
  await p.selectOption("#format", "json");
  p.once("dialog", (d) => d.accept());
  await save("#save", "work/lines.json");
  await p.click("#pack");
  await save("#nodeTool", "work/lines.mjs");
  await p.click("#pack");
  await p.fill("#toolTitle", '택배 / "Order" <001> & 100%');

  // Force the manual clipboard path without touching the system clipboard.
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await p.click("#shareLink");
  const shareURL = new URL(await p.inputValue("#manualLink"));
  const decoded = Buffer.from(
    shareURL.hash.split(".")[1],
    "base64url",
  ).toString("utf8");
  assert.ok(
    !decoded.includes("PRIVATE-942") && !decoded.includes("Taipei"),
    "Link included a marked record",
  );
  assert.deepEqual(
    JSON.parse(decoded).recipe,
    JSON.parse(readFileSync("work/lines.json", "utf8")),
  );
  const receiver = await browser.newPage({
    viewport: { width: 375, height: 812 },
    locale: "ko-KR",
  });
  receiver.setDefaultTimeout(5000);
  await receiver.context().setOffline(true);
  await receiver.goto(home);
  await receiver.goto(home + shareURL.hash);
  await receiver.waitForSelector("#toolName:visible");
  assert.equal(await receiver.inputValue("#raw"), "");
  assert.equal(
    await receiver.innerText("#toolName"),
    '택배 / "Order" <001> & 100%',
  );
  await receiver.fill("#raw", next);
  assert.deepEqual(JSON.parse(await receiver.innerText("#out")), expected);
  receiver.once("dialog", (d) => d.dismiss());
  await receiver.goto(home + "#routes");
  await receiver.waitForURL(home + shareURL.hash);
  assert.equal(
    await receiver.inputValue("#raw"),
    next,
    "Declining another link must preserve this draft",
  );
  await receiver.close();
  const incomplete = await browser.newPage();
  await incomplete.goto(home + shareURL.hash.slice(0, -6));
  assert.ok(
    await incomplete.isVisible("#linkError"),
    "Broken links must not silently run a different tool",
  );
  await incomplete.close();
  await save("#confirm", "work/lines.html");
  const command = (args) =>
    JSON.parse(
      execFileSync(process.execPath, args, {
        input: next,
        encoding: "utf8",
        timeout: 5000,
      }),
    );
  assert.deepEqual(command(["cli.js", "work/lines.json", "json"]), expected);
  assert.deepEqual(command(["work/lines.mjs", "json"]), expected);
  await p.context().setOffline(true);
  await p.goto(pathToFileURL("work/lines.html").href);
  assert.equal(await p.innerText("#toolName"), '택배 / "Order" <001> & 100%');
  await p.click("#batchOpen");
  await p.setInputFiles("#batchFiles", [
    { name: "morning.txt", mimeType: "text/plain", buffer: Buffer.from(next) },
    {
      name: "noon.log",
      mimeType: "text/plain",
      buffer: Buffer.from("Order=0001 | City=Luxembourg"),
    },
  ]);
  await p.selectOption("#batchFormat", "json");
  const zip = p.waitForEvent("download");
  await p.click("#runBatch");
  const files = unzipSync(readFileSync(await (await zip).path()));
  assert.deepEqual(JSON.parse(strFromU8(files["001-morning.json"])), expected);
  assert.deepEqual(JSON.parse(strFromU8(files["002-noon.json"])), [
    { Result: "0001 / Luxembourg" },
  ]);
  await p.click("#batchClose");
  await p.fill("#raw", next + "\nbroken line");
  assert.equal(await p.isDisabled("#download"), true);
  assert.match(await p.innerText("#out"), /lines 4/);
  await p.fill("#raw", next);
  assert.deepEqual(JSON.parse(await p.innerText("#out")), expected);
  await p.click("#next");
  await p.click("#editRow");
  await p.locator("#recordFields textarea").last().fill("대전 | City=error");
  await p.click("#recordSave");
  assert.ok(await p.isVisible("#recordError"));
  await p.locator("#recordFields textarea").last().fill("대전");
  await p.click("#recordSave");
  assert.equal(await p.inputValue("#raw"), next.replace("서울", "대전"));
  await p.click("#toggleTool");
  await p.click("#pack");
  await save("#confirm", "work/second.html");
  await p.goto(pathToFileURL("work/second.html").href);
  await p.fill("#raw", next);
  assert.deepEqual(JSON.parse(await p.innerText("#out")), expected);
  await p.goto(home);
  const file = p.waitForEvent("filechooser");
  await p.click("#load");
  await (await file).setFiles("work/lines.json");
  await p.fill("#raw", next);
  await p.selectOption("#format", "json");
  assert.deepEqual(JSON.parse(await p.innerText("#out")), expected);
  assert.deepEqual(errors, []);
  console.log(
    "Verified extraction and transformation replay in HTML, JSON recipe, CLI and multi-file ZIP, including ambiguous edits and blank lines.",
  );
} finally {
  await browser.close();
}
