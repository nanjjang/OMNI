// Two people must never receive one number after an edit or deletion.
// The same values must come back from Excel, even for formula-like strings.
// No visitor, pending input or trial entry may ride inside a reusable tool.
import { chromium, webkit, firefox } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { read } from "./engine.js";
import { parseLink } from "./share.js";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { webkit, firefox }[process.argv[3]] || chromium;
const dir = "work/entry-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
const b = await engine.launch();
const errors = [],
  traffic = [];
async function view(url, width = 1360, locale = "en-US") {
  const ctx = await b.newContext({
    locale,
    viewport: { width, height: 910 },
    colorScheme: width < 360 ? "dark" : "light",
    reducedMotion: "reduce",
    offline: url.startsWith("file:"),
  });
  ctx.setDefaultTimeout(8500);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  if (url.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/i.test(r.url())) traffic.push(r.url().slice(0, 100));
    });
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
async function check(p) {
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  if (engine !== chromium) return;
  const r = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
}
async function download(p, id, file) {
  const done = p.waitForEvent("download");
  await p.click("#" + id);
  await (await done).saveAs(dir + file);
  return dir + file;
}
const name = "#entryFields .field-text input",
  number = "#entryFields .field-serial input",
  cards = "#entryOutput .printCard";
async function fill(p, v, t = 0) {
  await p.fill(name, v);
  await p.locator("#entryFields .entryTiles label").nth(t).click();
}
async function add(p, v, t) {
  await fill(p, v, t);
  await p.click("#entrySave");
  assert.equal(await p.textContent("#entryIssue"), "");
}
async function discard(p, selector) {
  let approved = false;
  p.once("dialog", async (d) => {
    assert.equal(d.type(), "confirm");
    approved = true;
    await d.accept();
  });
  await p.click(selector);
  assert.ok(approved);
}
const src = "#raw";
const values = (p) => p.inputValue(src).then(read);
const demo = base + "#checkin";
try {
  const p = await view(demo);
  await p.waitForSelector(name);
  await p.press(name, "Enter");
  assert.equal(await p.inputValue(src), "");
  assert.equal(await p.getAttribute(name, "aria-invalid"), "true");
  await fill(p, "W".repeat(450));
  await p.click("#entrySave");
  assert.match(await p.innerText("#entryIssue"), /fit|long/);
  assert.equal(await p.inputValue(src), "");
  await fill(p, "=7+10", 1);
  await p.press(name, "Enter");
  assert.equal(await p.inputValue(number), "A-002");
  await add(p, "<b>Alix</b>", 2);
  assert.equal(await p.locator(cards + " .printTitle b").count(), 0);
  assert.equal(await p.innerText(cards + " .printTitle"), "<b>Alix</b>");
  await discard(p, ".entryRecord:first-child button:last-child");
  assert.equal(await p.inputValue(number), "A-003");
  await add(p, "PRIVATE-5012");
  await p.click(".entryRecord:first-child .bar button:first-child");
  assert.equal(await p.inputValue(number), "A-003");
  await p.fill(name, "PRIVATE-7482");
  await p.click("#entrySave");
  const rows = [
    ["=7+10", "Engineering", "A-001"],
    ["PRIVATE-7482", "Design", "A-003"],
  ];
  assert.deepEqual((await values(p)).rows, rows);
  const excel = await download(p, "entrySource", "saved.xlsx");
  const csv = readFileSync(
    await download(p, "entryExport", "labels.csv"),
    "utf8",
  );
  assert.deepEqual(read(csv).rows, [
    ["'=7+10", "ENGINEERING", "A-001"],
    ["PRIVATE-7482", "DESIGN", "A-003"],
  ]);
  await p.fill(name, "PENDING-1524");
  await p.click("#openGrid");
  await p.click("#rawView");
  const original = await p.inputValue(src);
  const extra = "Code,Name,Team,Notes\nA-800,Jo,Design,Keep me";
  await p.fill(src, extra);
  await p.click("#showEntry");
  assert.ok(await p.isVisible("#entryBlocked"));
  assert.equal(await p.inputValue(src), extra);
  const twice = "Code,Name,Team\nA-800,Jo,Design\nA-800,Ari,Product";
  await p.fill(src, twice);
  await p.click("#showEntry");
  assert.match(await p.innerText("#entryBlocked"), /Duplicate/);
  assert.equal(await p.inputValue(src), twice);
  await p.fill(src, original);
  await p.click("#showEntry");
  assert.equal(await p.inputValue(name), "PENDING-1524");
  await p.click("#lang");
  assert.equal(await p.inputValue(name), "PENDING-1524");
  await p.click("#lang");
  await p.click("#shareForm");
  await p.click("#shareLink");
  const link = await p.inputValue("#manualLink");
  const shared = parseLink(new URL(link).hash);
  assert.doesNotMatch(JSON.stringify(shared), /PRIVATE-|PENDING-/);
  await p.click("#formCustomize");
  await p.fill("#fieldTrial .field-text input", "TRIAL-4668");
  await p.click("#fieldPlan button:nth-child(2)");
  await p.fill("#choiceList", "Art\nArt");
  assert.ok(await p.isDisabled("#keepFields"));
  await p.fill("#choiceList", "Art\nSound");
  await p.click("#fieldPlan button:nth-child(3)");
  await p.fill("#firstNumber", "V-009");
  await p.click("#moveFieldUp");
  await p.click("#keepFields");
  assert.equal(await p.inputValue("#manualLink"), "");
  const formFile = await download(p, "confirm", "studio.html");
  assert.ok(
    !/PRIVATE-|PENDING-|TRIAL-/.test(readFileSync(formFile, "utf8")),
    "A real name or a trial value leaked into the saved document",
  );
  const o = await view(pathToFileURL(formFile).href, 320, "ko-KR");
  await o.waitForSelector(name);
  assert.equal(await o.inputValue(src), "");
  assert.equal(await o.inputValue(name), "");
  assert.equal(await o.inputValue(number), "V-009");
  assert.deepEqual(
    await o.locator("#entryFields .entryTiles span").allTextContents(),
    ["Art", "Sound"],
  );
  await add(o, "미나", 1);
  assert.deepEqual(await values(o), {
    keys: ["Name", "Code", "Team"],
    rows: [["미나", "V-009", "Sound"]],
  });
  assert.equal(await o.inputValue(number), "V-010");
  assert.equal(await o.innerText(cards + " .printDetail"), "SOUND");
  await o.locator(cards).screenshot({ path: dir + "phone.png" });
  await check(o);
  await o.click("#lastPass");
  await o.locator("#passImage").screenshot({ path: dir + "shown.png" });
  await download(o, "savePass", "pass.png");
  await check(o);
  await o.click("[data-close=mobilePass]");
  await o.click("#entryPrint");
  await o.click("[data-color=indigo]");
  await o.click("#viewPass");
  await download(o, "savePass", "indigo.png");
  await o.click("[data-close=mobilePass]");
  const proof = await download(o, "saveSheets", "sheet.html");
  const printed = await view(pathToFileURL(proof).href, 1050);
  await printed.locator(".printCard").screenshot({ path: dir + "paper.png" });
  assert.equal(await printed.innerText(".printTitle"), "미나");
  const r = await view(base + new URL(link).hash, 390);
  await r.setInputFiles("#entryWorkbook", excel);
  await r.waitForFunction(
    () => document.getElementById("entryCount").textContent === "2",
  );
  assert.deepEqual((await values(r)).rows, rows);
  assert.equal(await r.inputValue(number), "A-004");
  await add(r, "Noah", 3);
  await r.fill("#entrySearch", "private");
  assert.deepEqual(
    await r.locator(".entryRecord .entryCode").allTextContents(),
    ["A-003"],
  );
  assert.equal(
    read(readFileSync(await download(r, "entryExport", "all.csv"), "utf8")).rows
      .length,
    3,
  );
  await r.click(".entryPass");
  assert.equal(await r.innerText("#passValue"), "A-003");
  await download(r, "savePass", "filtered.png");
  await r.click("[data-close=mobilePass]");
  await check(r);
  // Repackage an ordinary Studio rule as a table-free multiline note tool.
  const author = await view(base, 1200);
  await author.click("#rawView");
  await author.fill(src, "Topic,Note\nWisdom,Only here");
  await author.fill("#rule", "{{Topic}} — {{Note}}");
  await author.selectOption("#format", "json");
  await author.click("#pack");
  await author.click("#openForm");
  await author.click("#formCustomize");
  await author.click("#fieldPlan button:nth-child(2)");
  await author.selectOption("#fieldKind", "note");
  await author.fill("#fieldTrial textarea", "One\nTwo");
  assert.match(await author.textContent("#trialResult"), /One\nTwo/);
  await check(author);
  await author.click("#keepFields");
  const notebook = await view(
    pathToFileURL(await download(author, "confirm", "note.html")).href,
    375,
  );
  await notebook.fill(name, "0012");
  const body = 'Comma, "quotes" |\n다음 줄';
  await notebook.fill("#entryFields textarea", body);
  await notebook.click("#entrySave");
  assert.deepEqual((await values(notebook)).rows, [["0012", body]]);
  assert.deepEqual(
    Object.values(
      JSON.parse(
        readFileSync(
          await download(notebook, "entryExport", "notes.json"),
          "utf8",
        ).replace(/^\ufeff/, ""),
      )[0],
    ),
    ["0012 — " + body],
  );
  assert.deepEqual(
    await notebook.evaluate(() => Object.keys(localStorage)),
    [],
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(traffic, []);
  execFileSync("python", ["test/entries.py", dir], { stdio: "inherit" });
  console.log(
    engine.name(),
    "IDs survive edits, deletion and XLSX resumption. Offline forms preserve Unicode and multiline text. Drafts stayed out of HTML and links.",
  );
} finally {
  await b.close();
}
