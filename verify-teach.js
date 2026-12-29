// Critical path. A wrong guess changes product labels, a stale scan can
// enable Apply after an edit, and teaching examples must not travel with the
// downloaded mini app. Replay with different order, text, width and suffix.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const browser = await engine.launch();
mkdirSync("work", { recursive: true });
async function contrast(page) {
  if (engine !== chromium) return;
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
}
const answer = (p, part) => p.locator(".teachAnswer").filter({ hasText: part });
async function paste(p, text) {
  await p
    .locator("#teachRows textarea")
    .first()
    .evaluate((el, text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      const options = { bubbles: true, cancelable: true, clipboardData };
      const event = new ClipboardEvent("paste", options);
      // Firefox ignores supplied data on synthetic paste events. Supply the same
      // isolated payload without reading or changing the system clipboard.
      if (event.clipboardData?.getData("text/plain") !== text)
        Object.defineProperty(event, "clipboardData", { value: clipboardData });
      el.dispatchEvent(event);
    }, text);
}
try {
  const ctx = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1390, height: 916 },
    reducedMotion: "reduce",
  });
  const errors = [];
  ctx.on("page", (page) => page.on("pageerror", (e) => errors.push(e.message)));
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage();
  await p.goto(base + "#teach");
  await p.evaluate(() => document.fonts.ready);
  await answer(p, "203064").hover();
  assert.deepEqual(await p.locator(".teachInput mark").allTextContents(), [
    "2",
    "03064",
  ]);
  assert.ok(await p.isDisabled("#teachApply"));
  await answer(p, "#03064").hover();
  assert.deepEqual(await p.locator(".teachInput mark").allTextContents(), [
    "03064",
  ]);
  await contrast(p);
  if (engine === chromium) await p.screenshot({ path: "work/teach.png" });
  await answer(p, "#03064").press("Enter");
  await answer(p, "#816").press("Enter");
  await p.waitForSelector("#teachApply:enabled");
  assert.match(await p.innerText("#teachMore"), /#018 · PORTO/);
  await contrast(p);
  await p.click("#teachApply");
  const expected =
    "#0042 · SEOUL\n#10527 · TOKYO\n#816 · LONDON\n#03064 · LIMA\n#018 · PORTO\n#8993 · DENVER\n#00432 · RECIFE";
  assert.equal(await p.innerText("#out"), expected);
  await p.click("#undo");
  assert.match(await p.innerText("#out"), /JP-10527-WHITE/);
  await p.click("#redo");
  assert.equal(await p.innerText("#out"), expected);
  await p.click("#teachOpen");
  await p.waitForSelector("#teachApply:enabled");
  const changed = p.locator("#teachRows textarea").nth(1);
  await changed.fill("Something else");
  assert.ok(await p.isDisabled("#teachApply"));
  await p.getByText(/examples don.t fit one rule/i).waitFor();
  await p.keyboard.press("Escape");
  assert.equal(await p.innerText("#out"), expected);
  await p.click("#reset");
  await p.click("#rawView");
  const raw =
    "SKU,City\nUS-x015-OAK,Hong Kong\nCA-p00211-TEAK,New York\nNL-t3-BLUE-S,Seoul";
  await p.fill("#raw", raw);
  await p.click("#teachOpen");
  await paste(p, "@X015 / HONG KONG\r\n@P00211 / NEW YORK\r\n");
  await p
    .locator(".teachAnswer bdi")
    .filter({ hasText: /^@T3 \/ SEOUL$/ })
    .click();
  // The current rows still cannot distinguish a real hyphenated field from
  // concatenation of unrelated number and letter groups. Make that choice explicit.
  await p.locator("#teachRules:visible").waitFor();
  assert.ok(await p.isDisabled("#teachApply"));
  await p
    .locator(".teachRule")
    .filter({ hasText: "SKU|part:2:-|upper" })
    .click();
  await p.waitForSelector("#teachApply:enabled");
  await p.selectOption("#teachMode", "source");
  await p.fill("#teachName", "City");
  assert.ok(await p.isDisabled("#teachApply"));
  await p.fill("#teachName", "Tag");
  await p.click("#teachApply");
  await p.selectOption("#format", "json");
  assert.deepEqual(JSON.parse(await p.innerText("#out"))[2], {
    SKU: "NL-t3-BLUE-S",
    City: "Seoul",
    Tag: "@T3 / SEOUL",
  });
  await p.click("#pack");
  const file = p.waitForEvent("download");
  await p.click("#confirm");
  const path = "work/taught-" + engine.name() + ".html";
  await (await file).saveAs(path);
  assert.doesNotMatch(readFileSync(path, "utf8"), /p00211|P00211|US-x015-OAK/);
  const fresh = await ctx.newPage();
  await fresh.goto(pathToFileURL(path).href);
  await fresh.fill("#raw", "City,SKU\nSão Paulo,A3-Z00744-INK-XXL-12");
  assert.deepEqual(JSON.parse(await fresh.innerText("#out")), [
    {
      SKU: "A3-Z00744-INK-XXL-12",
      City: "São Paulo",
      Tag: "@Z00744 / SÃO PAULO",
    },
  ]);

  // Do not silently discard a failure beyond the first visible records.
  await p.click("#reset");
  if (!(await p.isVisible("#raw"))) await p.click("#rawView");
  await p.fill(
    "#raw",
    raw + "\nNL-t3-BLUE-S,Seoul".repeat(2450) + "\nmissing,Paris",
  );
  await p.click("#teachOpen");
  await paste(p, "@X015 / HONG KONG\n@P00211 / NEW YORK");
  await p.locator("#teachErrors").filter({ hasText: "2454" }).waitFor();
  assert.ok(await p.isDisabled("#teachApply"));
  await p.keyboard.press("Escape");

  // A sparse input column is evidence, never its own predictor. A manually
  // entered answer far below the visible rows must veto an otherwise valid fill.
  if (!(await p.isVisible("#raw"))) await p.click("#rawView");
  const csv = readFileSync("examples/labels.csv", "utf8")
    .replace(/\r\n/g, "\n")
    .trimEnd();
  await p.fill(
    "#raw",
    csv +
      "\nPT-018-SAND,Porto,".repeat(3581) +
      "\nFR-225-OAK,Paris,Keep this answer",
  );
  await p.click("#teachOpen");
  await p.locator("#teachErrors").filter({ hasText: "3589" }).waitFor();
  assert.ok(await p.isDisabled("#teachApply"));
  await p.keyboard.press("Escape");
  if (!(await p.isVisible("#raw"))) await p.click("#rawView");
  await p.fill("#raw", csv);
  await p.click("#teachOpen");
  await p.waitForSelector("#teachApply:enabled");
  assert.match(
    await p.innerText("#teachMore"),
    /#018 · PORTO[\s\S]*#00432 · RECIFE/,
  );
  await contrast(p);
  if (engine === chromium) await p.screenshot({ path: "work/fill.png" });
  await p.click("#teachApply");
  await p.selectOption("#format", "json");
  const completed = JSON.parse(await p.innerText("#out"));
  assert.deepEqual(
    completed.map((v) => v.Label),
    [
      "#0042 · SEOUL",
      "#10527 · TOKYO",
      "#816 · LONDON",
      "#03064 · LIMA",
      "#018 · PORTO",
      "#8993 · DENVER",
      "#00432 · RECIFE",
    ],
  );
  assert.deepEqual(
    completed.map((v) => [v.SKU, v.City]),
    csv
      .split("\n")
      .slice(1)
      .map((line) => line.split(",").slice(0, 2)),
  );
  await p.click("#undo");
  assert.equal(JSON.parse(await p.innerText("#out"))[5].Label, "");
  assert.equal(await p.inputValue("#raw"), csv);
  await p.click("#redo");
  await p.click("#teachOpen");
  await p.waitForSelector("#teachApply:enabled");
  assert.match(await p.innerText("#teachFilling"), /3 blanks in Label/);
  await p.keyboard.press("Escape");
  const small = await browser.newContext({
    locale: "ko-KR",
    viewport: { width: 320, height: 740 },
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const m = await small.newPage();
  m.setDefaultTimeout(8000);
  m.on("pageerror", (e) => errors.push(e.message));
  await m.goto(base + "#gallery");
  await m.click('[data-starter="teach"]');
  await answer(m, "#03064").waitFor();
  await m.evaluate(() => document.fonts.ready);
  await contrast(m);
  assert.ok(
    await m.evaluate(() =>
      [
        ...document.querySelectorAll("#teachDialog,.teachCells,.teachAnswer"),
      ].every((el) => el.scrollWidth <= el.clientWidth + 1),
    ),
  );
  await answer(m, "#03064").click();
  await answer(m, "#816").click();
  await m.waitForSelector("#teachApply:enabled");
  if (engine === chromium) await m.screenshot({ path: "work/teach-ko.png" });
  await m.click("#teachApply");
  assert.match(await m.innerText("#out"), /#816 · 광주\n#03064 · 제주/);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "The split digits were traced, stale answers disabled, a late missing field blocked apply, and a portable tool reproduced a new label without its examples.",
  );
} finally {
  await browser.close();
}
