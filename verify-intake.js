// Verify the actual three handoffs after a two-way edit of a repeated
// value. A stale preview, a hidden first row or an altered second message
// would cause a different downstream order or accidental disclosure.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const b = await engine.launch();
const out = "work/intake-" + engine.name() + "/";
const unexpected = [];
mkdirSync(out, { recursive: true });
async function start(width, locale, hash = "") {
  const c = await b.newContext({
    locale,
    viewport: { width, height: width < 600 ? 784 : 916 },
    offline: base.startsWith("file:"),
    colorScheme: width < 600 ? "dark" : "light",
    reducedMotion: "reduce",
  });
  const p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => unexpected.push(e.message));
  if (base.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) unexpected.push(r.url().slice(0, 90));
    });
  await p.goto(base + hash);
  return p;
}
async function audit(page) {
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll("dialog[open],.intakeBody,.intakeActions"),
    ]
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.id || e.className || "page"),
  );
  assert.deepEqual(overflow, []);
  if (engine !== chromium) return;
  const a = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    a.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]),
    [],
  );
}
async function save(page, id, name) {
  const pending = page.waitForEvent("download");
  await page.click("#" + id);
  const file = out + name;
  await (await pending).saveAs(file);
  return file;
}
const value = (p, r, c) =>
  p.locator('.noteTarget[data-row="' + r + '"][data-col="' + c + '"]');
try {
  const p = await start(1320, "en-US");
  await p.fill("#rule", "{{Name}} / {{Code}}");
  const draft = await p.inputValue("#raw");
  const prior = await p.innerText("#out");
  const rows = Array.from({ length: 11 }, (_, i) => [
    String(i + 4).padStart(4, "0"),
    "서울",
    "queue-" + i + "-private",
    i === 9 ? "=1+1" : "A 🟢",
  ]);
  const raw =
    rows
      .map(([id, city, note, part], i) =>
        i % 2
          ? "Queue: " +
            note +
            "\nCity： " +
            city +
            "\nAction=" +
            part +
            "\nID: " +
            id
          : "ID: " +
            id +
            "\nCity: " +
            city +
            "\nQueue: " +
            note +
            "\nAction=" +
            part,
      )
      .join("\n\n") + "\n\n";
  if (engine === chromium) {
    // Isolated synthetic clipboard data avoids reading or replacing the OS clipboard.
    await p.evaluate((source) => {
      const data = new DataTransfer();
      data.setData("text/plain", source);
      document.body.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, raw);
  } else {
    await p.click("#pasteData");
    await p.fill("#intakeRaw", raw);
  }
  await p.waitForSelector("#intakeNext:enabled");
  // Row 10 has the same city as its neighbours. A table arrow should
  // cross the page and select its exact second line, not another Seoul.
  await value(p, 8, 1).focus();
  await p.keyboard.press("ArrowDown");
  assert.equal(await p.innerText("#intakeLine"), "Source · line 47");
  await p.click("#intakeOrigin");
  const cityAt = raw.lastIndexOf("City： 서울") + "City： ".length;
  assert.deepEqual(
    await p
      .locator("#intakeRaw")
      .evaluate((el) => [el.selectionStart, el.selectionEnd]),
    [cityAt, cityAt + 2],
  );
  // Moving the text caret back into the second (reordered) card should
  // reveal Queue on the first page, even though Queue comes third there.
  await p
    .locator("#intakeRaw")
    .evaluate(
      (el, i) => el.setSelectionRange(i, i),
      raw.indexOf("queue-1-private"),
    );
  await p.keyboard.press("ArrowRight");
  assert.equal(await p.innerText("#intakeGrid .pointed"), "queue-1-private");
  await p.click("#intakeNext");
  await value(p, 9, 1).click();
  await p.fill("#noteValue", "부산, 3층");
  assert.equal(await p.textContent("#noteLine"), "City： 부산, 3층");
  await audit(p);
  await p.press("#noteValue", "Enter");
  await p.waitForSelector("#intakeUndo:enabled");
  const updated = raw.split("\n");
  updated[46] = "City： 부산, 3층";
  assert.equal(await p.inputValue("#intakeRaw"), updated.join("\n"));
  assert.equal(
    readFileSync(await save(p, "intakeText", "edited.txt"), "utf8"),
    updated.join("\n"),
  );
  await p.click("#intakeUndo");
  assert.equal(await p.inputValue("#intakeRaw"), raw);
  await value(p, 9, 1).click();
  await p.fill("#noteValue", "부산, 3층");
  await p.click("#noteApply");
  rows[9][1] = "부산, 3층";
  const book = await save(p, "intakeExcel", "orders.xlsx");
  // A separate spreadsheet reader checks leading zeros, literal formulas,
  // Unicode and every field in the actual downloaded workbook.
  const result = execFileSync(
    "python",
    [
      "-c",
      [
        "import json, sys, openpyxl",
        "s=openpyxl.load_workbook(sys.argv[1],data_only=False).active",
        "assert all(c.data_type != 'f' for row in s for c in row)",
        "print(json.dumps(list(s.values)))",
      ].join("\n"),
      book,
    ],
    { encoding: "utf8" },
  );
  assert.deepEqual(JSON.parse(result), [
    ["ID", "City", "Queue", "Action"],
    ...rows,
  ]);
  await p.click("#intakeGuide");
  await p.check('#guideFields input[value="1"]');
  await p.fill(".search input", "부산");
  await p.click("#guidePrepare");
  const html = readFileSync(
    await save(p, "guideDownload", "public.html"),
    "utf8",
  );
  assert.doesNotMatch(html, /queue-9-private|queue-8-private|=1\+1/);
  const model = JSON.parse(
    html.match(/id="guidePayload">([\s\S]*?)<\/script>/)[1],
  );
  assert.deepEqual(model.rows, [["0013", "부산, 3층"]]);
  assert.deepEqual(model.keys, ["ID", "City"]);
  await p.click("#guideExit");
  await p.waitForSelector("#intake[open]");
  p.once("dialog", (d) => d.dismiss());
  await p.click("#intakeUse");
  assert.ok(await p.isVisible("#intake"));
  await p.fill("#intakeRaw", raw + "ID: 0123\nCity: Berlin");
  await p.waitForSelector("#intakeProblem:visible");
  for (const id of ["intakeUse", "intakeExcel", "intakeGuide"])
    assert.ok(await p.isDisabled("#" + id));
  await p.keyboard.press("Escape");
  assert.equal(await p.inputValue("#raw"), draft);
  assert.equal(await p.innerText("#out"), prior);
  await p.context().close();

  const phone = await start(320, "ko-KR", "#paste");
  await phone.waitForSelector(".noteTarget");
  await audit(phone);
  await phone.click("#intakeClear");
  await phone.click('[data-try="grid"]');
  assert.equal(await phone.locator("#intakeGrid tbody tr").count(), 3);
  await phone.click("#intakeHeaders");
  assert.equal(await phone.locator("#intakeGrid tbody tr").count(), 2);
  await phone.click("#intakeData");
  await audit(phone);
  await phone.click("#intakeUse");
  await phone.waitForSelector("#sheet tr.selected");
  assert.match(await phone.inputValue("#raw"), /0007/);
  assert.equal(await phone.locator("#sheet tbody tr").count(), 3);
  await phone.click("#tryCards");
  await phone.fill(
    "#intakeRaw",
    "From=Seoul | To=Seoul\nFrom=Seoul | To=Seoul",
  );
  await value(phone, 1, 1).click();
  await phone.fill("#noteValue", "Paris | To=Vienna");
  await phone.click("#noteApply");
  await phone.waitForSelector("#noteError:not(:empty)");
  assert.equal(
    await phone.inputValue("#intakeRaw"),
    "From=Seoul | To=Seoul\nFrom=Seoul | To=Seoul",
  );
  await phone.fill("#noteValue", "Paris");
  await phone.click("#noteApply");
  phone.once("dialog", (d) => d.accept());
  await phone.click("#intakeUse");
  await phone.waitForSelector("#inputPattern:visible");
  await phone.click("#rawView");
  await phone.fill("#raw", "From=Ghana | To=Cairo");
  await phone.click("#tableView");
  assert.equal(await phone.innerText('#sheet td[data-field="1"]'), "Cairo");
  assert.deepEqual(unexpected, []);
  console.log(
    engine.name(),
    "A single reordered note changed exactly one line. Excel kept all cells as text. The guide included only the reviewed fields and row. The old draft survived cancellation. Mobile kept the first record, rejected ambiguous edits and replayed a new message.",
  );
} finally {
  await b.close();
}
