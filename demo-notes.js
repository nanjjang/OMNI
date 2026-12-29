// The screenshots, text, XLSX and guide all come from the working browser
// controls. No page scripts are replaced for the capture.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export async function capture(
  ko,
  base = pathToFileURL("dist/index.html").href,
) {
  const lang = ko ? "ko" : "en",
    suffix = ko ? "-ko" : "";
  const tr = (a, b) => (ko ? b : a);
  const folder = "work/notes-film-" + lang + "/";
  mkdirSync(folder, { recursive: true });
  const results = {},
    errors = [];
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({
      locale: tr("en-US", "ko-KR"),
      colorScheme: "light",
      offline: base.startsWith("file:"),
      viewport: { width: 1340, height: 996 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    });
    ctx.setDefaultTimeout(10500);
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    if (base.startsWith("file:"))
      ctx.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url().slice(0, 40));
      });
    const p = await ctx.newPage();
    await p.goto(base + "#paste");
    const cell = '.noteTarget[data-row="1"][data-col="2"]';
    await p.waitForSelector(cell);
    await p.evaluate(() => document.fonts.ready);
    const original = await p.inputValue("#intakeRaw");
    const before = tr("Room: East studio", "장소: 동쪽 작업실"),
      after = tr("Room: Lab 2", "장소: 실험실 2");
    const note = original.split("\n");
    assert.equal(note[2], before);
    assert.equal(note[5], before);
    writeFileSync(folder + "Start.txt", original);
    const shot = async (page, key, selector, points = {}) => {
      const el = page.locator(selector).first();
      const b = await el.boundingBox();
      const anchors = {};
      for (const [name, s] of Object.entries(points)) {
        const a = await page.locator(s).first().boundingBox();
        anchors[name] = { x: a.x - b.x, y: a.y - b.y, w: a.width, h: a.height };
      }
      const bytes = await el.screenshot({
        path: folder + key + ".png",
        animations: "disabled",
        scale: "device",
      });
      results[key] = {
        w: b.width,
        h: b.height,
        anchors,
        data: "data:image/png;base64," + bytes.toString("base64"),
      };
    };
    const save = async (selector, name) => {
      const wait = p.waitForEvent("download");
      await p.click(selector);
      await (await wait).saveAs(folder + name);
    };
    const head = await p.textContent("#typefaces");
    const logo = await p.locator(".brand svg").evaluate((el) => el.outerHTML);
    const tableValues = async (page, selector) =>
      page
        .locator(selector + " tbody tr")
        .evaluateAll((rows) =>
          rows.map((row) => [...row.cells].slice(1).map((c) => c.textContent)),
        );
    const expect = ko
      ? [
          ["09:00", "빛으로 그리는 스케치", "동쪽 작업실", "0042"],
          ["09:45", "손바닥 기상 관측소", "동쪽 작업실", "0058"],
          ["14:10", "빗소리 채집", "소리방", "0136"],
        ]
      : [
          ["09:00", "Sketching with light", "East studio", "0042"],
          ["09:45", "A tiny weather station", "East studio", "0058"],
          ["14:10", "Recording rain", "Listening room", "0136"],
        ];
    assert.deepEqual(await tableValues(p, "#intakeGrid"), expect);
    const coordinates = {
      old: '.noteTarget[data-row="0"][data-col="2"]',
      change: cell,
    };
    await p.hover(cell);
    await p.waitForFunction(() =>
      document.getElementById("intakeLine").textContent.includes("6"),
    );
    await shot(p, "note", "#intakeRaw");
    await shot(p, "before", "#intakeGrid", coordinates);
    await shot(p, "origin", "#intakeOrigin");
    const overflow = await p
      .locator("#intakeGrid")
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    assert.ok(overflow < 2, "Clip hides " + overflow + " pixels");
    await p.screenshot({ path: folder + "studio.png", scale: "css" });
    await p.click(cell);
    await p.mouse.move(10, 10);
    await p.locator("#noteValue").press("End");
    const action = {
      input: "#noteValue",
      apply: "#noteApply",
      line: "#noteLine mark",
    };
    await shot(p, "start", "#noteCell", action);
    for (const [i, text] of (ko
      ? ["실", "실험", "실험실", "실험실 2"]
      : ["L", "La", "Lab", "Lab 2"]
    ).entries()) {
      await p.fill("#noteValue", text);
      await shot(p, "type" + i, "#noteCell", action);
    }
    await p.click("#noteApply");
    await p.waitForSelector("#intakeUndo:enabled");
    note[5] = after;
    expect[1][2] = tr("Lab 2", "실험실 2");
    assert.equal(await p.inputValue("#intakeRaw"), note.join("\n"));
    await p.mouse.move(1, 1);
    await shot(p, "changed", "#intakeGrid", coordinates);
    await shot(p, "updated", "#intakeOrigin");
    await p.click("#intakeOrigin");
    await shot(p, "edited", "#intakeRaw");
    await p.mouse.move(1, 1);
    await p.screenshot({ path: "work/paste" + suffix + ".png", scale: "css" });
    await save("#intakeText", "Updated.txt");
    assert.equal(readFileSync(folder + "Updated.txt", "utf8"), note.join("\n"));
    await save("#intakeExcel", "Schedule.xlsx");
    await shot(p, "actions", ".intakeActions", {
      excel: "#intakeExcel",
      guide: "#intakeGuide",
    });
    await p.click("#intakeGuide");
    await p.waitForSelector("#guideFields input");
    for (const i of [1, 2])
      await p.check('#guideFields input[value="' + i + '"]');
    await p.selectOption("#guideHeading", "1");
    await p.selectOption("#guideLeading", "0");
    await p.fill("#guideTitle", tr("Open Studio Day", "열린 작업실"));
    await p.fill("#guideSummary", tr("Saturday workshops", "토요일 워크숍"));
    await p.click('#guideColors [data-tone="forest"]');
    await p.click("#guidePrepare");
    await save("#guideDownload", "Programme.html");
    const sheet = await ctx.newPage();
    await sheet.goto(base);
    const chosen = sheet.waitForEvent("filechooser");
    await sheet.click("#open");
    await (await chosen).setFiles(folder + "Schedule.xlsx");
    await sheet.waitForFunction(
      () =>
        document.querySelector("#sheet tbody tr:nth-child(2) td:last-child")
          ?.textContent === "0058",
    );
    assert.deepEqual(await tableValues(sheet, "#sheet"), expect);
    await shot(sheet, "sheet", "#sheet", {
      room: '#sheet tbody tr:nth-child(2) [data-field="2"]',
    });
    await ctx.setOffline(true);
    const reader = await ctx.newPage();
    await reader.setViewportSize({ width: 570, height: 1200 });
    await reader.goto(pathToFileURL(folder + "Programme.html").href);
    await reader.waitForSelector(".record");
    await reader.evaluate(() => document.fonts.ready);
    const model = JSON.parse(await reader.textContent("#guidePayload"));
    assert.deepEqual(
      model.rows,
      expect.map((row) => row.slice(0, 3)),
    );
    assert.doesNotMatch(
      readFileSync(folder + "Programme.html", "utf8"),
      /["']0058["']/,
    );
    await shot(reader, "programme", "#omniReader .wrap", {
      middle: ".record:nth-child(2)",
    });
    await shot(reader, "session", "#omniReader .record:nth-child(2)");
    assert.deepEqual(errors, []);
    console.log(
      lang,
      "Only line six changed. Both orders kept their codes. The offline guide omits every code.",
    );
    return { lang, folder, images: results, head, logo, note, expect };
  } finally {
    await browser.close();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const data = await capture(
    process.argv.includes("--ko"),
    process.argv.find((s) => /^https?:/.test(s)),
  );
  console.log(
    Object.entries(data.images)
      .map(([k, v]) => k + " " + Math.round(v.w) + "×" + Math.round(v.h))
      .join(", "),
  );
}
