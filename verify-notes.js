// The location and field order of a reply are deliberately different.
// Exercise the actual writer, a second spreadsheet implementation and the
// original-text editor, including the old draft behind the nested dialogs.
import { chromium, firefox, webkit } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const b = await engine.launch();
const out = "work/roundtrip-" + engine.name() + "/";
const unexpected = [];
mkdirSync(out, { recursive: true });

async function page(ko, hash) {
  const p = await b.newPage({
    locale: ko ? "ko-KR" : "en-US",
    viewport: ko ? { width: 320, height: 700 } : { width: 1352, height: 958 },
    offline: base.startsWith("file:"),
    colorScheme: ko ? "dark" : "light",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8200);
  p.on("pageerror", (e) => unexpected.push(e.message));
  if (base.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) unexpected.push(r.url().slice(0, 80));
    });
  await p.goto(base + hash);
  return p;
}
async function save(p, id, name) {
  const download = p.waitForEvent("download");
  await p.click(id);
  await (await download).saveAs(out + name);
}

try {
  const mobile = await page(true, "#roundtrip");
  await mobile.waitForSelector(".rvConflict");
  assert.deepEqual(
    await mobile.locator(".rvConflict .rvVal bdi").allTextContents(),
    ["빗물 정원", "소리방", "옥상 테라스"],
  );
  const initial = await mobile.inputValue("#intakeRaw");
  await mobile.click("#rvViewRetained");
  assert.deepEqual(
    await mobile.locator(".rvKept .rvVal bdi").allTextContents(),
    ["08:50", "09:00"],
  );
  await mobile.click("#rvViewRetained");
  await mobile.click("#rvBulk");
  assert.equal(await mobile.locator(".rvConflict input").isChecked(), false);
  await mobile.locator(".rvConflict summary").click();
  await mobile.waitForSelector(".rvConflict .rvNewLine");
  assert.equal(
    await mobile.textContent(".rvConflict .rvNewLine"),
    "장소: 옥상 테라스",
  );
  const oversize = await mobile
    .locator("#sheetReview,#rvResult,.rvFoot,.rvVals,.rvEdit,.rvBar")
    .evaluateAll((es) =>
      es
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.id || e.className),
    );
  assert.deepEqual(oversize, []);
  await mobile.click("#rvApply");
  await mobile.waitForSelector("#intakeUndo:enabled");
  const expected = initial.split("\n");
  expected[5] = "장소: 실험실 2";
  expected[7] = "시각: 09:55";
  assert.equal(await mobile.inputValue("#intakeRaw"), expected.join("\n"));
  await mobile.click("#intakeUndo");
  assert.equal(await mobile.inputValue("#intakeRaw"), initial);
  await mobile.close();

  const p = await page(false, "");
  await p.waitForSelector("#pasteData");
  const draft = await p.inputValue("#raw");
  const source = Array.from({ length: 24 }, (_, i) => {
    const fields = [
      "ID: " + String(Math.floor(i / 2)).padStart(4, "0"),
      "Desk: " + (i % 2 ? "B" : "A"),
      "Room： Hall",
      "Internal = private-" + i,
    ];
    if (i % 3 === 1) fields.reverse();
    return fields.join("\n");
  });
  const notes = source.join("\n\n") + "\n";
  await p.click("#pasteData");
  await p.fill("#intakeRaw", notes);
  await p.click("#reviewNotes");
  await p.click("#rvSend");
  await p.locator("#rvFields label").filter({ hasText: "Room" }).click();
  assert.ok(
    await p.isDisabled("#rvSave"),
    "Duplicate IDs require a second key.",
  );
  await p.selectOption("#rvExtra", "Desk");
  await save(p, "#rvSave", "Sent.xlsx");
  execFileSync("python", ["test/return_sheet.py", out]);
  await p.click("#rvReceive");
  const file = async (slot, name) => {
    await p.setInputFiles("#rv" + slot + "File", out + name + ".xlsx");
    await p.waitForFunction((slot) => {
      const marked = document.querySelector("#rv" + slot + "Slot.loaded");
      return marked || !document.querySelector("#rvError").hidden;
    }, slot);
  };
  await file("New", "Returned");
  await file("Old", "Formula");
  assert.match(await p.textContent("#rvError"), /formula/i);
  assert.ok(
    await p.isDisabled("#rvStart"),
    "A bad original cannot silently disable conflict detection.",
  );
  await file("Old", "Sent");
  await file("New", "Number");
  assert.match(await p.textContent("#rvError"), /C2/);
  await file("New", "Hidden");
  assert.match(await p.textContent("#rvError"), /hidden/i);
  await file("New", "Zeros");
  await p.click("#rvStart");
  await p.waitForSelector("#rvError");
  assert.match(await p.textContent("#rvError"), /leading zeros/);
  assert.equal(await p.inputValue("#intakeRaw"), notes);
  await file("New", "Returned");
  await p.click("#rvStart");
  await p.waitForSelector(".rvOption");
  await p.click("#rvBulk");
  await p.click("#rvNext");
  await p.click("#rvNext");
  await p
    .locator(".rvEdit")
    .filter({ hasText: "Lab 23" })
    .locator("input")
    .uncheck();
  assert.equal(
    await p
      .locator(".rvEdit")
      .filter({ hasText: "Clear value" })
      .locator("input")
      .isChecked(),
    false,
  );
  assert.ok(
    await p
      .locator(".rvEdit")
      .filter({ hasText: "Needs one line" })
      .locator("input")
      .isDisabled(),
  );
  await p.fill("#rvFind", "Lab 1");
  await p
    .locator(".rvEdit")
    .filter({ has: p.getByText("Lab 1", { exact: true }) })
    .locator("input")
    .uncheck();
  await p.fill("#rvFind", "");
  await p.click("#rvApply");
  await p.waitForSelector("#intakeUndo:enabled");
  const actual =
    source
      .map((s, i) =>
        [0, 1, 20, 21, 23].includes(i)
          ? s
          : s.replace("Room： Hall", "Room： Lab " + i),
      )
      .join("\n\n") + "\n";
  assert.equal(await p.inputValue("#intakeRaw"), actual);
  await save(p, "#intakeText", "Revised.txt");
  assert.equal(readFileSync(out + "Revised.txt", "utf8"), actual);
  await p.click("#intakeUndo");
  assert.equal(await p.inputValue("#intakeRaw"), notes);
  await p.click("[data-close=intake]");
  assert.equal(await p.inputValue("#raw"), draft);
  assert.deepEqual(unexpected, []);
  console.log(
    engine.name(),
    "The guest sheet excluded all internal fields. Only chosen lines changed after the reply was reordered. A conflict, a local correction, omitted rows and unsafe cells stayed intact. Undo restored the complete text.",
  );
} finally {
  await b.close();
}
