// Open an actual two-sheet order project after the workbook is gone.
// Validate the result against the packaged CLI, then reconnect a workbook
// only if its source AND reference data still match the saved project.
import { chromium, firefox, webkit } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const browser = await engine.launch();
const dir = "work/projects-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
const errors = [];
const workbook = "examples/OMNI-Dispatch.xlsx";
const dataFile = dir + "Delivery.omni.json";
async function open(ko, route) {
  const p = await browser.newPage({
    locale: ko ? "ko-KR" : "en-US",
    viewport: ko ? { width: 360, height: 801 } : { width: 1376, height: 930 },
    colorScheme: ko ? "dark" : "light",
    offline: base.startsWith("file:"),
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(9700);
  p.on("pageerror", (e) => errors.push(e.message));
  if (base.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url().slice(0, 89));
    });
  await p.goto(base + route);
  await p.waitForSelector("#workButton");
  return p;
}
async function save(p, id, name) {
  const pending = p.waitForEvent("download");
  await p.click(id);
  await (await pending).saveAs(name);
}
async function load(p, file) {
  const pending = p.waitForEvent("filechooser");
  await p.click("#open");
  await (await pending).setFiles(file);
}
const python = (code, ...args) =>
  execFileSync(process.platform === "win32" ? "python" : "python3", [
    "-c",
    code,
    ...args,
  ]);
try {
  const p = await open(false, "#origin");
  await p.waitForSelector("#valueDetails[open]");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#valueDetails", { state: "hidden" });
  const reference = await p.inputValue("#raw");
  const before = await p.innerText("#out");
  assert.match(before, /0460,#0004 \/ 부산,09:00 to 10:00/);
  const current = await p.textContent("#index");
  await save(p, "#download", dir + "Before.csv");
  await p.locator("#workButton").focus();
  await p.keyboard.press("Control+s");
  await p.waitForSelector("#workDialog[open]");
  await p.fill("#workName", "Delivery · Friday");
  await save(p, "#workConfirm", dataFile);
  const data = JSON.parse(readFileSync(dataFile, "utf8"));
  const cli = (file) =>
    spawnSync(process.execPath, ["dist/omni-cli.mjs", "replay", file]);
  const replay = cli(dataFile);
  assert.equal(replay.status, 0, replay.stderr.toString());
  assert.deepEqual(replay.stdout, readFileSync(dir + "Before.csv"));
  // A file with a different schema must not make the original workbook
  // or the prior rule inaccessible. Swapping back is itself reversible.
  const replacement = "SKU,Team\n0007,Blue\n0048,Red";
  await load(p, {
    name: "Other.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(replacement),
  });
  await p.waitForSelector("#workSwitch");
  assert.equal(await p.inputValue("#raw"), replacement);
  await p.click("#workSwitch");
  assert.equal(await p.innerText("#out"), before);
  assert.equal(await p.inputValue("#raw"), reference);
  assert.equal(await p.textContent("#index"), current);
  assert.ok(await p.locator("#copyBook").isVisible());
  await p.click("#workSwitch");
  assert.equal(await p.inputValue("#raw"), replacement);
  await p.click("#workSwitch");
  p.once("dialog", (d) => d.accept());
  await p.selectOption("#demo", { index: 1 });
  assert.notEqual(await p.inputValue("#raw"), reference);
  await p.click("#workSwitch");
  assert.equal(await p.innerText("#out"), before);
  assert.ok(await p.isVisible("#copyBook"));
  await p.click("#workForget");
  assert.equal(await p.textContent("#workBefore"), "");
  await p.close();
  const q = await open(true, "");
  await q.click("#rawView");
  const unsaved = "이름,도시\n민서,서울\n태오,부산";
  await q.fill("#raw", unsaved);
  await q.click("#workButton");
  await q.fill("#workName", "내가 쓰던 표");
  await q.click("#workRemember");
  await q.fill("#raw", unsaved.replace("서울", "제주"));
  await q.click("#workSwitch");
  assert.equal(await q.inputValue("#raw"), unsaved);

  // A valid visible page can hide a failure on row 501.
  const broken = dir + "Broken.omni.json";
  writeFileSync(
    broken,
    JSON.stringify({
      ...data,
      reference: null,
      sheet: null,
      active: 0,
      row: 0,
      recipe: [{ name: "Code", template: "{{SKU|part:2:-}}" }],
      source: ["SKU,City", ...Array(500).fill("XA-0022,Oslo"), "bad,Lima"].join(
        "\n",
      ),
    }),
  );
  assert.notEqual(cli(broken).status, 0);
  await load(q, broken);
  await q.waitForSelector("#workError");
  assert.match(await q.textContent("#workError"), /501/);
  assert.equal(await q.inputValue("#raw"), unsaved);
  assert.ok(await q.isHidden("#workResume"));
  await q.click("#workCancel");

  await load(q, dataFile);
  await q.waitForSelector("#workResume:visible");
  assert.equal(await q.inputValue("#raw"), unsaved);
  await q.waitForSelector("#workContents .recordFields dd");
  const preview = () => q.innerText(".recordFields");
  assert.match(await preview(), /#0004 \/ 부산/);
  // Two consecutive orders use different lookup rows. Show the matched row,
  // even when a different reference happens to occur first in the workbook.
  await q.click("#workNext");
  assert.match(await preview(), /HELSINKI/);
  await q.click('[data-record="reference"]');
  assert.match(await preview(), /West entrance, third floor/);
  assert.doesNotMatch(await preview(), /North hall/);
  assert.equal(await q.inputValue("#raw"), unsaved);
  await q.click("#workSaved");
  assert.match(await preview(), /North hall, first floor/);
  await q.click('[data-record="result"]');
  assert.ok(
    await q
      .locator("#workDialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await q.click("#workResume");
  assert.equal(await q.inputValue("#raw"), reference);
  assert.equal(await q.innerText("#out"), before);
  assert.ok(
    (await q.isHidden("#copyBook")) || (await q.isDisabled("#copyBook")),
  );
  await save(q, "#download", dir + "Restored.csv");
  assert.deepEqual(readFileSync(dir + "Restored.csv"), replay.stdout);
  await q.click("#workSwitch");
  assert.equal(await q.inputValue("#raw"), unsaved);
  await q.click("#workSwitch");
  assert.equal(await q.innerText("#out"), before);
  const altered = dir + "Later.xlsx";
  python(
    "from openpyxl import load_workbook\nimport sys\nb=load_workbook(sys.argv[1]);b['Pickup']['B2']='changed';b.save(sys.argv[2])",
    workbook,
    altered,
  );
  await q.click("#workButton");
  await q.setInputFiles("#workExcel", altered);
  await q.waitForSelector("#workError");
  assert.match(await q.textContent("#workError"), /값이나 행 순서/);
  assert.ok(await q.isVisible("#workConnect"));
  await q.setInputFiles("#workExcel", workbook);
  await q.waitForSelector("#workConnect", { state: "hidden" });
  await q.click("#workCancel");
  await q.click("#copyBook");
  await q.click("#wbAdd");
  await q.fill("#wbNew", "Restored");
  await q.check("#wbConsent");
  const copy = dir + "Restored.xlsx";
  await save(q, "#wbSave:enabled", copy);
  python(
    "from openpyxl import load_workbook\nfrom zipfile import ZipFile\nimport sys,csv\nb=load_workbook(sys.argv[1]);before=ZipFile(sys.argv[2]);after=ZipFile(sys.argv[1])\nfor n in before.namelist():\n if n.startswith('xl/worksheets/') or n=='xl/styles.xml': assert before.read(n)==after.read(n),n\nassert [list(r) for r in b['Restored'].values]==list(csv.reader(open(sys.argv[3],encoding='utf-8-sig')))",
    copy,
    workbook,
    dir + "Before.csv",
  );
  await q.keyboard.press("Escape");
  assert.ok(await q.isVisible("#workNotice"));
  q.once("dialog", (d) => d.accept());
  await q.click("#blank");
  assert.ok(await q.isHidden("#workNotice"));
  assert.equal(await q.textContent("#workBefore"), "");
  assert.equal(await q.inputValue("#raw"), "");
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "Desktop, a second phone tab, CLI and the reattached workbook agree. Row 501 blocked opening. A changed lookup sheet was refused. Both imports could be reversed.",
  );
} finally {
  await browser.close();
}
