// Generate both exercises from the running app. Reopen the exported
// workbooks in a fresh tab, also offline, without the sample route.
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { zipSync, strToU8 } from "fflate";
import assert from "node:assert/strict";
const app =
  process.argv.find((a) => /^https?:/.test(a)) ||
  pathToFileURL("dist/index.html").href;
const b = await chromium.launch();
const files = {
  "OMNI.html": readFileSync("dist/index.html"),
  "LICENSE.txt": readFileSync("LICENSE"),
  "NOTICE.txt": readFileSync("NOTICE"),
};

async function exercise(ko) {
  const tr = (en, k) => (ko ? k : en);
  const lang = ko ? "ko" : "en";
  const suffix = ko ? "-ko" : "";
  const folder = "work/sheet-replies-" + lang + "/";
  mkdirSync(folder, { recursive: true });
  const ctx = await b.newContext({
    locale: ko ? "ko-KR" : "en-US",
    viewport: { width: 1344, height: 1000 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    colorScheme: "light",
    offline: app.startsWith("file:"),
  });
  ctx.setDefaultTimeout(11200);
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const p = await ctx.newPage();
  const save = async (page, id, name) => {
    const wait = page.waitForEvent("download");
    await page.click(id);
    await (await wait).saveAs(folder + name);
    files[lang + "/" + name] = readFileSync(folder + name);
  };
  const read = (name) => strToU8(name);
  const capture = async (name, id = "#sheetReview") =>
    p.locator(id).screenshot({ path: folder + name + ".png" });
  await p.goto(app + "#roundtrip");
  await p.waitForSelector(".rvConflict");
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.move(0, 0);
  const start = await p.inputValue("#intakeRaw");
  files[lang + "/Notes.txt"] = read(start);
  writeFileSync(folder + "Notes.txt", start);
  const independent = start.split("\n");
  independent[5] = tr("Room: Lab 2", "장소: 실험실 2");
  independent[7] = tr("Time: 09:55", "시각: 09:55");
  const complete = independent.slice();
  complete[11] = tr("Room: Roof terrace", "장소: 옥상 테라스");
  assert.deepEqual(
    await p.locator(".rvConflict .rvVal bdi").allTextContents(),
    ko
      ? ["빗물 정원", "소리방", "옥상 테라스"]
      : ["Rain garden", "Listening room", "Roof terrace"],
  );
  await capture("review");
  await p.click("#rvViewRetained");
  assert.deepEqual(await p.locator(".rvKept .rvVal bdi").allTextContents(), [
    "08:50",
    "09:00",
  ]);
  await capture("retained");
  await p.click("#rvViewRetained");
  await p.click("#rvBack");
  await p.mouse.move(0, 0);
  await capture("config");
  await save(p, "#rvSampleOld", "Original.xlsx");
  await save(p, "#rvSampleNew", "Returned.xlsx");
  await p.click("#rvStart");
  await p.click("#rvBulk");
  await p.mouse.move(0, 0);
  await capture("selected");
  await p.screenshot({ path: "work/roundtrip" + suffix + ".png" });
  await p.locator(".rvConflict summary").click();
  await p.waitForSelector(".rvConflict .rvNewLine");
  await p.mouse.move(0, 0);
  await capture("detail");
  await p.click("#rvApply");
  await p.waitForSelector("#intakeUndo:enabled");
  await p.mouse.move(0, 0);
  await capture("final", "#intake");
  assert.equal(await p.inputValue("#intakeRaw"), independent.join("\n"));
  await save(p, "#intakeText", "Keep-local-room.txt");
  await p.click("#intakeUndo");
  assert.equal(await p.inputValue("#intakeRaw"), start);
  await ctx.setOffline(true);
  const q = await ctx.newPage();
  await q.goto(pathToFileURL("dist/index.html").href);
  await q.click("#pasteData");
  await q.fill("#intakeRaw", start);
  await q.click("#reviewNotes");
  for (const [slot, name] of [
    ["Old", "Original"],
    ["New", "Returned"],
  ]) {
    await q.setInputFiles("#rv" + slot + "File", folder + name + ".xlsx");
    await q.waitForSelector("#rv" + slot + "Slot.loaded");
  }
  await q.click("#rvStart");
  await q.click("#rvBulk");
  await q.locator(".rvConflict input").check();
  await q.click("#rvApply");
  await q.waitForSelector("#intakeUndo:enabled");
  assert.equal(await q.inputValue("#intakeRaw"), complete.join("\n"));
  await save(q, "#intakeText", "Use-returned-room.txt");
  assert.equal(
    files[lang + "/Keep-local-room.txt"].toString(),
    independent.join("\n"),
  );
  assert.equal(
    files[lang + "/Use-returned-room.txt"].toString(),
    complete.join("\n"),
  );
  await q.setViewportSize({ width: 382, height: 840 });
  await q.click('[data-close="intake"]');
  await q.goto("about:blank");
  await q.goto(pathToFileURL("dist/index.html").href + "#roundtrip");
  await q.waitForSelector(".rvConflict");
  await q.selectOption("#rvFilter", "both");
  await q.locator(".rvConflict summary").click();
  await q.waitForSelector(".rvNewLine");
  await q.mouse.move(0, 0);
  await q.evaluate(() => document.fonts.ready);
  await q.screenshot({ path: "work/roundtrip-phone" + suffix + ".png" });
  assert.deepEqual(errors, []);
  console.log(
    lang,
    "An independent reopen preserves 09:00. Only the chosen reply can move the last class to the roof.",
  );
  await ctx.close();
}
try {
  await exercise(false);
  await exercise(true);
} finally {
  await b.close();
}
files["READ-ME.txt"] = strToU8(
  [
    "OMNI    /    We both edited the schedule.",
    "",
    "All sessions in this exercise are fictional. Extract the archive before starting.",
    "Open OMNI.html in a browser. Select Paste data and paste the contents of en/Notes.txt.",
    "1. Choose Review Excel edits. Match by Code.",
    "2. Under Review changes, open en/Returned.xlsx. Also add en/Original.xlsx.",
    "3. Compare. The rows and the columns moved. The codes did not.",
    "4. Click Kept 1 local edit. The time you changed to 09:00 is safe. Click it again.",
    "5. Select simple edits. The workshop with code 0058 moves to Lab 2 at 09:55.",
    "6. You changed 0136 from Rain garden to Listening room. Someone else chose Roof terrace.",
    "   Keep your room by leaving this change unchecked, or tick it to take the returned room.",
    "7. Apply. Save TXT and compare with Keep-local-room.txt or Use-returned-room.txt.",
    "   Undo restores the text you pasted. Nothing is saved to a server.",
    "",
    "Use only text cells on one worksheet. Keep the ID and headers intact. If you have changed the",
    "notes since sending the workbook, include the original so both edits can be detected.",
    "",
    "OMNI    /    같은 시간표를 둘이 고쳤어요.",
    "",
    "가상 수업을 담은 예시입니다. 압축을 풀고 시작하세요.",
    "OMNI.html을 브라우저에서 열고 붙여넣기를 누른 뒤 ko/Notes.txt 내용을 붙여 넣으세요.",
    "1. 엑셀 수정 반영을 누르고 기준 열은 번호로 지정하세요.",
    "2. 수정본 열기에서 ko/Returned.xlsx를 고르세요. 보낸 원본으로 ko/Original.xlsx도 추가하세요.",
    "3. 비교하기를 누르세요. 행과 열의 순서를 바꿔도 번호가 같으면 같은 수업이에요.",
    "4. 내 수정 1건 유지를 눌러 09:00으로 바꾼 값이 남았는지 확인한 다음 한 번 더 누르세요.",
    "5. 일반 수정 선택을 누르세요. 0058 수업은 09:55에 실험실 2에서 열려요.",
    "6. 0136 수업은 원래 빗물 정원이었어요. 나는 소리방으로, 동료는 옥상 테라스로 바꿨어요.",
    "   소리방을 유지하려면 그대로 두세요. 옥상 테라스로 옮기려면 해당 항목을 선택하세요.",
    "7. 반영한 다음 TXT로 저장해 Keep-local-room.txt 또는 Use-returned-room.txt와 비교해 보세요.",
    "   실행 취소 화살표를 누르면 붙여 넣은 원문으로 돌아가요. 자료는 서버에 저장되지 않아요.",
    "",
    "셀은 한 시트에 텍스트로 입력하고 기준 값과 열 이름은 그대로 두세요.",
    "파일을 보낸 뒤 내 메모도 수정했다면 원본 파일을 꼭 함께 열어야 양쪽 수정을 구분할 수 있어요.",
    "",
    "github.com/nanjjang/OMNI    ·    MIT",
    "",
  ].join("\r\n"),
);
writeFileSync(
  "work/OMNI-Review-Kit.zip",
  zipSync(files, { level: 6, mtime: new Date(2026, 3, 15, 9, 0) }),
);
