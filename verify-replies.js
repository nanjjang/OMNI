// An omitted person or column must be absent from the actual HTML bytes.
// A preview edit must not become part of the file. A returned edit must
// affect only its keyed text, even after the sender moves and edits records.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { parseOriginalPage } from "./review-page-data.js";

const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const folder = "work/replies-" + engine.name() + "/";
mkdirSync(folder, { recursive: true });
const browser = await engine.launch();
const errors = [];
async function open(url, small = false) {
  const context = await browser.newContext({
    locale: small ? "ko-KR" : "en-US",
    offline: url.startsWith("file:"),
    viewport: small
      ? { width: 320, height: 700 }
      : { width: 1250, height: 960 },
    reducedMotion: "reduce",
    colorScheme: small ? "dark" : "light",
  });
  const p = await context.newPage();
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => errors.push(e.message));
  if (url.startsWith("file:"))
    p.on("request", (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url().slice(0, 100));
    });
  await p.goto(url);
  return p;
}
async function save(p, button, name) {
  const [d] = await Promise.all([p.waitForEvent("download"), p.click(button)]);
  const path = folder + name;
  await d.saveAs(path);
  return path;
}
async function layout(p, selector) {
  const overflow = await p
    .locator(selector)
    .evaluateAll((nodes) =>
      nodes
        .filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map((n) => n.id || n.className || n.tagName),
    );
  assert.deepEqual(overflow, []);
  if (engine === chromium) {
    const scan = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
    );
  }
}
try {
  const p = await open(base + "#reply");
  await p.waitForSelector("#rvPageBody");
  const original = await p.inputValue("#intakeRaw");
  // Use a private column to choose only two records. Changing a filter
  // alone must never change what will be shared.
  await p.click("#rmScope summary");
  await p.fill("#rmFilter", "Crew 2");
  await p.click("#rmOnly");
  await p.fill("#rmFilter", "Crew 3");
  await p.click("#rmAdd");
  await p.fill("#rmFilter", "Crew 1");
  const note = "Room & time only.\nLiteral </script> and @@PAYLOAD@@";
  await p.fill("#rmNote", note);
  await layout(p, "#sheetReview,.rvBody,.rmInside,.rmRole,.rvFoot");
  await p.click("#rvPreview");
  const frame = p.frameLocator("#rmFrame");
  await frame.locator("#field-1").fill("10:21");
  await p.click("#rmDevice");
  await frame.locator("#review").click();
  await frame.locator("#summary").waitFor();
  assert.equal(await frame.locator("#download").isVisible(), false);
  const html = await save(p, "#rmSave", "original.html");
  const markup = readFileSync(html, "utf8");
  assert.doesNotMatch(
    markup,
    /10:21|Crew [1-4]|Staff rehearsal|Sketching with light/,
  );
  const sent = parseOriginalPage(markup);
  assert.equal(sent.note, note);
  assert.deepEqual(sent.rows, [
    ["0058", "09:45", "A tiny weather station", "East studio"],
    ["0136", "14:10", "Recording rain", "Listening room"],
  ]);
  assert.deepEqual(sent.editable, ["Time", "Room"]);

  // The participant opens the downloaded file with networking disabled.
  // The original session name is for context only. Neither the session nor
  // the untouched room should occur in the reply.
  const url = pathToFileURL(html).href;
  const r = await open(url, true);
  await r.waitForSelector("#field-1");
  assert.equal(await r.textContent("#note"), note);
  assert.equal(await r.locator("#fields input").count(), 2);
  assert.equal(await r.inputValue("#field-1"), "09:45");
  await r.click("#index summary");
  await r.fill("#search", "weather");
  await r.press("#search", "Enter");
  assert.equal(await r.isDisabled("#next"), true);
  await r.click("#resetSearch");
  await r.fill("#field-3", "Lab 2");
  await r.fill("#field-1", "09:55");
  await r.click("#next");
  assert.equal(await r.inputValue("#field-3"), "Listening room");
  await r.fill("#field-1", "");
  await r.click("#review");
  await r.waitForSelector("#summary");
  await layout(r, "html,.rail,#editor,#fields,#summary,.pair");
  const reply = await save(r, "#download", "reply.json");
  const text = readFileSync(reply, "utf8");
  assert.doesNotMatch(
    text,
    /Crew|Session|weather|Listening room|Staff|Room & time/,
  );
  const response = JSON.parse(text);
  assert.deepEqual(response.rows, [
    {
      id: ["0058"],
      changes: [
        { field: "Time", from: "09:45", to: "09:55" },
        { field: "Room", from: "East studio", to: "Lab 2" },
      ],
    },
    { id: ["0136"], changes: [{ field: "Time", from: "14:10", to: "" }] },
  ]);
  const reopened = await open(url);
  await reopened.setInputFiles("#file", reply);
  await reopened.waitForSelector("#fields .modified");
  assert.equal(await reopened.inputValue("#field-3"), "Lab 2");
  await reopened.click("#next");
  assert.equal(await reopened.inputValue("#field-1"), "");
  assert.equal(await reopened.inputValue("#field-3"), "Listening room");
  // Try the in-memory original first. Reject a change to a real ID
  // deliberately not included in the file, without applying earlier edits.
  await p.click("#rmUse");
  await p.waitForSelector("#rvOldSlot.loaded");
  const bad = text.replace("0136", "0042");
  await p.setInputFiles("#rvNewFile", {
    name: "reply.json",
    mimeType: "application/json",
    buffer: Buffer.from(bad),
  });
  await p.click("#rvStart");
  await p.waitForSelector("#rvError");
  assert.match(await p.innerText("#rvError"), /0042/);
  assert.equal(await p.inputValue("#intakeRaw"), original);
  await p.click("#rvBack");
  const [first, second, third, last] = original.split("\n\n");
  const now = [
    third,
    last,
    second.replace("09:45", "09:48"),
    first.replace("09:00", "08:50"),
  ].join("\n\n");
  await p.fill("#intakeRaw", now);
  await p.click("#reviewNotes");
  await p.setInputFiles("#rvNewFile", reply);
  await p.click("#rvStart");
  await p.waitForSelector("#rvResult");
  assert.equal(await p.isVisible("#rvBulk"), false);
  assert.equal(await p.isDisabled("#rvApply"), true);
  await p.click("#rvBack");
  // Studio treats an original as data. Extra code in an attachment
  // must not execute or cause a request during comparison.
  await p.setInputFiles("#rvOldFile", {
    name: "original.html",
    mimeType: "text/html",
    buffer: Buffer.from(
      markup + "<script>throw Error('Original attachment ran')</script>",
    ),
  });
  await p.click("#rvStart");
  await p.waitForSelector(".rvConflict");
  assert.deepEqual(
    await p.locator(".rvConflict .rvVal bdi").allTextContents(),
    ["09:45", "09:48", "09:55"],
  );
  await p.click("#rvBulk");
  assert.equal(await p.locator(".rvOption input:checked").count(), 1);
  assert.equal(await p.inputValue("#intakeRaw"), now);
  await p.click("#rvApply");
  const expected = now.replace(
    "Room: East studio\nCode: 0058",
    "Room: Lab 2\nCode: 0058",
  );
  assert.notEqual(expected, now);
  assert.equal(await p.inputValue("#intakeRaw"), expected);
  await p.click("#intakeUndo");
  assert.equal(await p.inputValue("#intakeRaw"), now);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "A private search selected two workshops. The HTML and reply excluded hidden data and preview edits. Reply recovery, out-of-scope rejection, a local conflict, a clear, reordered notes and exact undo were checked offline.",
  );
} finally {
  await browser.close();
}
