// The film and both sides of the offline kit use the shipping controls.
// Capture frame coordinates from the browser instead of hand-drawing forms.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync } from "fflate";
import { parseOriginalPage } from "./review-page-data.js";
import { read } from "./engine.js";
import { watchPages } from "./watch-build.js";
import { applyDecisions } from "./changes.js";

const local = pathToFileURL("dist/index.html").href;
export async function captureHandoff(ko, base = local) {
  const lang = ko ? "ko" : "en",
    suffix = ko ? "-ko" : "",
    folder = "work/handoff-" + lang + "/";
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 980 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
      locale: ko ? "ko-KR" : "en-US",
      colorScheme: "light",
      timezoneId: ko ? "Asia/Seoul" : "America/Los_Angeles",
      offline: base === local,
    });
    ctx.setDefaultTimeout(11500);
    const errors = [],
      images = {};
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    const save = async (p, selector, name) => {
      const [file] = await Promise.all([
        p.waitForEvent("download"),
        p.click(selector),
      ]);
      await file.saveAs(folder + name);
      if (!name.endsWith(".xlsx")) return readFileSync(folder + name, "utf8");
    };
    const shot = async (p, name, selector, marks = {}) => {
      await p.mouse.move(0, 0);
      await p.evaluate(() => document.fonts.ready);
      const target = p.locator(selector).first();
      await target.scrollIntoViewIfNeeded();
      const bounds = await target.boundingBox(),
        anchors = {};
      for (const [k, s] of Object.entries(marks)) {
        const a = await p.locator(s).first().boundingBox();
        anchors[k] = {
          x: a.x - bounds.x,
          y: a.y - bounds.y,
          w: a.width,
          h: a.height,
        };
      }
      const png = await target.screenshot({
        path: folder + name + ".png",
        scale: "device",
        animations: "disabled",
      });
      images[name] = {
        w: bounds.width,
        h: bounds.height,
        anchors,
        data: "data:image/png;base64," + png.toString("base64"),
      };
    };
    const doc = async (p, name, selector) => {
      await p.mouse.move(0, 0);
      await p.evaluate(() => document.fonts.ready);
      await p
        .locator(selector)
        .first()
        .screenshot({
          path: "work/handoff" + name + suffix + ".png",
          scale: "css",
          animations: "disabled",
        });
    };
    const p = await ctx.newPage();
    await p.goto(base + "#handoff");
    await p.waitForSelector("#rvResult");
    const head = await p.textContent("#typefaces"),
      logo = await p.locator(".brand svg").evaluate((el) => el.outerHTML);
    const source = read(await p.inputValue("#raw"));
    await p.click("#rvBack");
    const original = await save(p, "#rvSampleOld", "Pickup-Review.html");
    const sample = await save(p, "#rvSampleNew", "Original-reply.json");
    const scope = parseOriginalPage(original);
    assert.deepEqual(scope.rows, [
      ["0007", "Seoul", "2", "A1"],
      ["0460", "부산", "5", "A1"],
      ["0498", "Helsinki", "2", "B3"],
    ]);
    assert.doesNotMatch(original, /K9-0004|North hall|Tokyo/);
    const guest = await ctx.newPage();
    await guest.setViewportSize({ width: 520, height: 1120 });
    await guest.goto(pathToFileURL(folder + "Pickup-Review.html").href);
    await guest.click("#next");
    assert.equal(await guest.inputValue("#field-2"), "5");
    const marks = { units: "#field-2", desk: "#field-3", id: "#identifiers" };
    await shot(guest, "form", "#editor", marks);
    await guest.fill("#field-2", "8");
    await guest.locator("#field-2").blur();
    await shot(guest, "quantity", "#editor", marks);
    await guest.fill("#field-3", "B3");
    await guest.locator("#field-3").blur();
    await shot(guest, "edited", "#editor", marks);
    await guest.click("#review");
    await guest.waitForSelector("#summary");
    await shot(guest, "reply", "#summary", { save: "#download" });
    const reply = await save(guest, "#download", "Pickup-Reply.json");
    assert.deepEqual(JSON.parse(reply), JSON.parse(sample));
    await guest.close();
    await p.setInputFiles("#rvNewFile", folder + "Pickup-Reply.json");
    await p.click("#rvStart:enabled");
    await p.waitForSelector("#rvResult");
    await p.setViewportSize({ width: 600, height: 1160 });
    const rows = {
      conflict: ".rvConflict",
      units: ".rvConflict input",
      desk: ".rvEdit:last-child input",
      bulk: "#rvBulk",
      apply: "#rvApply",
    };
    await shot(p, "conflicts", "#sheetReview", rows);
    await p.click("#rvBulk");
    await shot(p, "picked", "#sheetReview", rows);
    await p.setViewportSize({ width: 1366, height: 980 });
    await doc(p, "-choices", "#sheetReview");
    await p.click("#rvApply");
    await p.waitForSelector("#ccUse:enabled");
    await p.check("#ccConsent");
    await doc(p, "", "#ccDialog");
    await shot(p, "desk", ".ccCheck", {
      value: "#ccList .ccMove",
      links: "#ccLinked",
    });
    await shot(p, "options", ".ccExport", {
      mode: "#ccBookLabel",
      agree: "#ccConsent",
      checked: "#ccBookStatus",
    });
    await save(p, "#ccDownload", "Dispatch-reviewed.xlsx");
    await p.check("#ccChanges");
    const patch = await save(p, "#ccDownload", "Desk.omni.changes.json");
    const expected = applyDecisions(source, patch).table;
    await p.check("#ccBook");
    await p.setViewportSize({ width: 390, height: 868 });
    await doc(p, "-phone", "#ccDialog");
    await p.click("#ccUse");
    await p.waitForSelector("#sheetReview", { state: "hidden" });
    assert.deepEqual(read(await p.inputValue("#raw")), expected);
    const csv = await save(p, "#download", "Linked-orders.csv");
    assert.deepEqual(read(csv).rows[9], [
      "0460",
      "#0004 / 부산",
      "10:30 to 11:30",
      "West entrance, third floor",
    ]);

    // Reattach the saved workbook in a completely new page. Capture the
    // actual reimport, including the selected order and adjacent records.
    const book = await ctx.newPage();
    await book.goto(base);
    const [picker] = await Promise.all([
      book.waitForEvent("filechooser"),
      book.click("#open"),
    ]);
    await picker.setFiles(folder + "Dispatch-reviewed.xlsx");
    await book
      .locator("#worksheetList button")
      .filter({ hasText: "Dispatch" })
      .click();
    await book.waitForFunction(() =>
      document.getElementById("raw").value.includes("K9-0004"),
    );
    assert.deepEqual(read(await book.inputValue("#raw")), expected);
    await book.keyboard.press("Control+k");
    await book.fill("#query", "#10");
    await book.waitForSelector('#matches [aria-selected="true"]');
    await book.keyboard.press("Enter");
    await book.waitForSelector("#sheet .selected");
    const selected = "#sheet .selected ";
    await book.click("#focusStudio");
    await book
      .locator("#sheet .selected")
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await book.mouse.move(0, 0);
    await shot(book, "saved", "#sheet", {
      selected: "#sheet .selected",
      id: selected + '[data-field="0"]',
      qty: selected + '[data-field="3"]',
      desk: selected + '[data-field="5"]',
    });
    assert.equal(await book.textContent(selected + '[data-field="5"]'), "B3");
    assert.equal(await book.textContent(selected + '[data-field="3"]'), "6");
    await doc(book, "-saved", ".source");
    assert.deepEqual(errors, []);
    console.log(
      lang,
      "Saved reply, linked table, replayed change file and reopened Dispatch agree for order 0460.",
    );
    return {
      lang,
      folder,
      images,
      head,
      logo,
      proof: { size: Buffer.byteLength(reply) },
    };
  } finally {
    await browser.close();
  }
}

const help = [
  "OMNI   /   Order 0460   /   Offline exercise",
  "",
  "EN",
  "Unzip all files and open only HTML you trust.",
  "Start at en/Watch.html for the film. Your choices make a real copy.",
  "To repeat the exchange from scratch, follow the steps below.",
  "1. Open en/Pickup-Review.html in a browser. Move to the second order, 0460.",
  "   Change Units from 5 to 8 and Desk from A1 to B3. Review and save a reply.",
  "   The completed reply is also in en/Pickup-Reply.json.",
  "2. Open OMNI.html and import OMNI-Dispatch.xlsx. Choose Dispatch.",
  "   Select Request edits → Replies and attach your reply and the original page.",
  "   Use Order as the ID. Compare the files.",
  "3. The workbook now has 6 units. Choose Select simple edits to keep 6 and",
  "   change the desk only. Preview the copy. F11 goes from A1 to B3.",
  "   Confirm which sheets are included, save a copy and compare it with Dispatch-reviewed.xlsx.",
  "4. To see the connected times, open the first Gallery example in OMNI.html.",
  "   Select the desk edit again. Preview the copy and choose Open in Studio.",
  "   Compare the CSV download with Linked-orders.csv or switch back to undo.",
  "   The approved field change is also saved as Desk.omni.changes.json.",
  "",
  "한국어",
  "압축을 전부 풀고 신뢰하는 출처의 HTML만 여세요.",
  "ko/Watch.html에서 영상을 보고 수량과 창구를 직접 골라 엑셀 사본을 저장해 보세요.",
  "답장부터 직접 주고받으려면 아래 순서를 따라 하세요.",
  "1. 브라우저에서 ko/Pickup-Review.html을 열고 두 번째 주문 0460으로 가세요.",
  "   Units를 5에서 8로, Desk를 A1에서 B3로 바꾼 뒤 답장을 확인하고 저장하세요.",
  "   ko/Pickup-Reply.json은 완성된 답장 예시예요.",
  "2. OMNI.html을 열고 파일 열기로 OMNI-Dispatch.xlsx의 Dispatch 시트를 고르세요.",
  "   수정 요청 → 수정본에서 답장과 보냈던 원본 검토 페이지를 선택하세요.",
  "   기준 열을 Order로 두고 비교하세요.",
  "3. 현재 표의 수량은 이미 6으로 바뀌었어요. 일반 수정 선택을 누르면 수량은 유지돼요.",
  "   사본에서 F11의 창구가 B3로 바뀌는지 확인하고 전체 시트 포함에 동의한 뒤 저장하세요.",
  "   완성된 Dispatch-reviewed.xlsx와 비교해 보세요.",
  "4. 연결된 수령 시각도 확인하려면 OMNI.html의 갤러리에서 첫 번째 예시를 여세요.",
  "   창구 수정만 골라 사본을 확인한 뒤 작업 공간에서 열어 보세요.",
  "   저장한 CSV를 Linked-orders.csv와 비교하거나 이전 작업 열기로 되돌리세요.",
  "   승인한 창구 변경만 담은 파일은 Desk.omni.changes.json이에요.",
  "",
  "https://github.com/nanjjang/OMNI",
].join("\r\n");

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const files = {
    "START HERE.txt": strToU8("\uFEFF" + help),
    "OMNI.html": readFileSync("dist/index.html"),
    "OMNI-Dispatch.xlsx": readFileSync("examples/OMNI-Dispatch.xlsx"),
    "LICENSE.txt": readFileSync("LICENSE"),
    "NOTICE.txt": readFileSync("NOTICE"),
  };
  const exercises = await watchPages();
  for (const ko of [false, true]) {
    const { lang, folder, images, proof } = await captureHandoff(
      ko,
      process.argv[2] || local,
    );
    writeFileSync(
      folder + "frames.json",
      JSON.stringify(
        Object.fromEntries(
          Object.entries(images).map(([k, { w, h, anchors }]) => [
            k,
            { w, h, anchors },
          ]),
        ),
      ),
    );
    for (const f of ["Pickup-Review.html", "Pickup-Reply.json"])
      files[lang + "/" + f] = readFileSync(folder + f);
    for (const f of [
      "Linked-orders.csv",
      "Desk.omni.changes.json",
      "Dispatch-reviewed.xlsx",
    ]) {
      if (ko) assert.deepEqual(files[f], readFileSync(folder + f));
      else files[f] = readFileSync(folder + f);
    }
    const lesson = exercises[lang];
    assert.deepEqual(
      files[lang + "/Pickup-Review.html"],
      Buffer.from(lesson.reply),
      "The film and Studio must share the same request",
    );
    files[lang + "/Watch.html"] = strToU8(lesson.offline);
    for (const asset of ["film.mp4", "poster.webp"])
      files[lang + "/" + asset] = readFileSync(lesson.folder + asset);
    console.log(lang, proof.size, "reply bytes");
  }
  writeFileSync(
    "work/OMNI-Handoff-Kit.zip",
    zipSync(files, { level: 9, mtime: new Date(1980, 0, 1) }),
  );
}
