// End to end. The same accepted cells have to survive an Excel copy, a
// change set and a linked in-memory table without altering the previous
// workspace. A restricted recipient must never receive the private column.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { applyDecisions } from "./changes.js";
import { read } from "./engine.js";
import { parseOriginalPage } from "./review-page-data.js";
import { workbook } from "./xlsx.js";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { webkit, firefox }[process.argv[3]] || chromium;
const b = await engine.launch(),
  errors = [];
const dir = "work/hand-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
async function open(url, phone = false) {
  const c = await b.newContext({
    viewport: phone
      ? { width: 320, height: 704 }
      : { width: 1366, height: 768 },
    offline: url.startsWith("file:"),
    locale: phone ? "ko-KR" : "en-US",
    reducedMotion: "reduce",
    colorScheme: phone ? "dark" : "light",
  });
  const p = await c.newPage();
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  return p;
}
async function save(p, id, name) {
  const [d] = await Promise.all([p.waitForEvent("download"), p.click(id)]);
  await d.saveAs(dir + name);
  return dir + name;
}
async function align(p) {
  const r = await p
    .locator("#ccDialog,.ccContent,.ccFoot,.ccMeta,.ccCheck,.ccExport,.ccHead")
    .evaluateAll((els) =>
      els
        .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.id || el.className),
    );
  assert.deepEqual(r, []);
  if (engine === chromium) {
    const check = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      check.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
  }
}
try {
  const p = await open(base + "#handoff");
  await p.waitForSelector("#rvResult");
  const original = await p.inputValue("#raw");
  await p.click(".rvConflict summary");
  assert.match(await p.innerText(".rvConflict .rvRecord"), /부산/);
  await p.click("#rvBulk");
  await p.click("#rvApply");
  await p.waitForSelector("#ccUse:enabled");
  assert.ok(await p.isDisabled("#ccDownload"));
  assert.match(await p.innerText("#ccList"), /F11/);
  assert.doesNotMatch(await p.innerText("#ccList"), /Units/);
  const effect = await p.innerText("#ccLinked");
  for (const v of [
    "09:00 to 10:00",
    "10:30 to 11:30",
    "North hall, first floor",
    "West entrance, third floor",
  ])
    assert.ok(effect.includes(v));
  await align(p);
  await p.check("#ccConsent");
  await save(p, "#ccDownload", "desk.xlsx");
  await p.check("#ccChanges");
  const patch = readFileSync(
    await save(p, "#ccDownload", "desk.omni.changes.json"),
    "utf8",
  );
  const source = read(original);
  const approved = applyDecisions(source, patch).table;
  assert.deepEqual(approved.rows[9], [
    "0460",
    "K9-0004-OAK",
    "부산",
    "6",
    "",
    "B3",
  ]);
  assert.doesNotMatch(patch, /K9-0004|부산|West entrance/);
  await p.click("#ccBack");
  await p.check(".rvConflict input");
  await p.click("#rvApply");
  await p.waitForSelector("#ccUse:enabled");
  assert.ok(
    await p.isDisabled("#ccDownload"),
    "Changed selection needs fresh consent",
  );
  await p.check("#ccConsent");
  await save(p, "#ccDownload", "both.xlsx");
  await p.click("#ccBack");
  await p.uncheck(".rvConflict input");
  await p.click("#rvApply");
  await p.click("#ccUse:enabled");
  await p.waitForSelector("#sheetReview", { state: "hidden" });
  assert.deepEqual(read(await p.inputValue("#raw")), approved);
  const result = read(
    readFileSync(await save(p, "#download", "linked.csv"), "utf8"),
  );
  assert.deepEqual(result.rows[9], [
    "0460",
    "#0004 / 부산",
    "10:30 to 11:30",
    "West entrance, third floor",
  ]);
  await p.click("#workSwitch");
  assert.equal(await p.inputValue("#raw"), original);
  assert.equal(await p.isDisabled("#copyBook"), false);
  const old = read(
    readFileSync(await save(p, "#download", "prior.csv"), "utf8"),
  );
  assert.equal(old.rows[9][2], "09:00 to 10:00");

  // Use the actual recipient file on a narrow screen. Both rows have
  // the same order number. Only line 02 and its Desk field may be sent.
  const m = await open(base, true);
  await m.click("#rawView");
  const raw =
    "Order,Line,Desk,Team\n0460,02,North,ShiftLeaderOnly\n0460,01,Keep,Only here";
  await m.fill("#raw", raw);
  await m.click("#reviewTable");
  await m.waitForSelector("#rvPageBody");
  await m.selectOption("#rvExtra", "Line");
  await m.selectOption('.rmRole select[aria-label="Desk"]', "edit");
  await m.click("#rmScope summary");
  await m.fill("#rmFilter", "ShiftLeaderOnly");
  await m.click("#rmOnly");
  await m.click("#rvPreview");
  const html = await save(m, "#rmSave", "to-guest.html");
  const markup = readFileSync(html, "utf8");
  assert.doesNotMatch(markup, /ShiftLeaderOnly|Only here/);
  assert.deepEqual(parseOriginalPage(markup).rows, [["0460", "02", "North"]]);
  const r = await open(pathToFileURL(html).href, true);
  await r.fill("#field-2", "=3+4");
  await r.click("#review");
  const reply = await save(r, "#download", "from-guest.json");
  await m.click("#rmUse");
  await m.setInputFiles("#rvNewFile", reply);
  await m.click("#rvStart:enabled");
  await m.click("#rvBulk");
  await m.click("#rvApply");
  await m.waitForSelector("#ccUse:enabled");
  await align(m);
  await save(m, "#ccDownload", "clean.xlsx");
  await m.click("#ccUse");
  assert.deepEqual(read(await m.inputValue("#raw")).rows, [
    ["0460", "02", "=3+4", "ShiftLeaderOnly"],
    ["0460", "01", "Keep", "Only here"],
  ]);
  execFileSync("python", ["test/handoff.py", dir], { stdio: "inherit" });

  // The same reply must not overwrite a desk controlled by a validation list.
  // A values-only copy still works.
  const prior = read(raw);
  const pkg = unzipSync(workbook(prior));
  const path = "xl/worksheets/sheet1.xml";
  pkg[path] = strToU8(
    strFromU8(pkg[path]).replace(
      "</worksheet>",
      '<dataValidations count="1"><dataValidation type="list" sqref="C2:C3"><formula1>"North,South"</formula1></dataValidation></dataValidations></worksheet>',
    ),
  );
  const locked = await open(base);
  const [picker] = await Promise.all([
    locked.waitForEvent("filechooser"),
    locked.click("#open"),
  ]);
  await picker.setFiles({
    buffer: Buffer.from(zipSync(pkg)),
    name: "Routes.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  await locked.waitForFunction(() =>
    document.getElementById("raw").value.includes("ShiftLeaderOnly"),
  );
  await locked.click("#reviewTable");
  await locked.click("#rvReceive");
  await locked.setInputFiles("#rvOldFile", html);
  await locked.setInputFiles("#rvNewFile", reply);
  await locked.click("#rvUseIds");
  await locked.click("#rvStart:enabled");
  await locked.click("#rvBulk");
  await locked.click("#rvApply");
  await locked.waitForSelector("#ccBook:disabled");
  assert.match(await locked.innerText("#ccBookStatus"), /validat/);
  assert.ok(await locked.isChecked("#ccTable"));
  await locked.click("#ccBack");
  assert.deepEqual(read(await locked.inputValue("#raw")), prior);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "A real recipient edited only line 02. Excel retained unselected cells, styles and types. Changing desks recomputed the pickup and switching back undid it. A validated column blocked workbook updates.",
  );
} finally {
  await b.close();
}
