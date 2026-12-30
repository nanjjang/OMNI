// Create the public pages and bilingual exercise from actual browser
// downloads. A stale site, leaked field or broken replay fails --check.
import { chromium } from "playwright";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { parseOriginalPage } from "./review-page-data.js";

const base =
  process.argv.find((s) => /^https?:/.test(s)) ||
  pathToFileURL("dist/index.html").href;
const check = process.argv.includes("--check");
const browser = await chromium.launch();
const files = {
  "OMNI.html": readFileSync("dist/index.html"),
  "LICENSE.txt": readFileSync("LICENSE"),
  "NOTICE.txt": readFileSync("NOTICE"),
};
const errors = [];
async function run(ko) {
  const lang = ko ? "ko" : "en",
    suffix = ko ? "-ko" : "";
  const root = "work/reply-kit-" + (check ? "check-" : "") + lang + "/";
  const site = "docs/reply" + suffix;
  const tr = (a, b) => (ko ? b : a);
  mkdirSync(root, { recursive: true });
  const ctx = await browser.newContext({
    locale: ko ? "ko-KR" : "en-US",
    viewport: { width: 1392, height: 1016 },
    reducedMotion: "reduce",
    colorScheme: "light",
    offline: base.startsWith("file:"),
  });
  ctx.setDefaultTimeout(12400);
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const save = async (p, id, name) => {
    const [d] = await Promise.all([p.waitForEvent("download"), p.click(id)]);
    await d.saveAs(root + name);
    const bytes = readFileSync(root + name);
    files[lang + "/" + name] = bytes;
    return bytes;
  };
  const add = (name, text) => {
    files[lang + "/" + name] = strToU8(text);
    writeFileSync(root + name, text);
  };
  const shot = async (p, name, object) => {
    if (check) return;
    await p.evaluate(() => document.fonts.ready);
    await p.mouse.move(0, 0);
    const path = "work/" + name + suffix + ".png";
    if (object) await p.locator(object).screenshot({ path });
    else await p.screenshot({ path });
  };
  const author = await ctx.newPage();
  await author.goto(base + "#reply");
  await author.waitForSelector("#rvPageBody");
  const source = await author.inputValue("#intakeRaw");
  const current = source.replace("09:00", "08:50").replace("09:45", "09:48");
  const room = tr(
    "Room: East studio\nCode: 0058",
    "장소: 동쪽 작업실\n번호: 0058",
  );
  const moved = tr("Room: Lab 2\nCode: 0058", "장소: 실험실 2\n번호: 0058");
  const expected = current.replace(room, moved);
  assert.notEqual(current, expected);
  add("1-Original.txt", source);
  add("2-Current.txt", current);
  add("3-Room-only.txt", expected);
  add("4-Both-changes.txt", expected.replace("09:48", "09:55"));
  await shot(author, "reply-maker");
  await author.click("#rvPreview");
  await author.frameLocator("#rmFrame").locator("#field-1").waitFor();
  const page = await save(author, "#rmSave", "OMNI-Review.html");
  await author.click("#rvPreview");
  await author.selectOption("#rmFormat", "json");
  const request = await save(author, "#rmSave", "Request.omni.review.json");
  await author.click("#rvPreview");
  await author.click("#rmCode");
  await shot(author, "relay-intro", "#xShow");
  await author.click("#xReveal");
  await shot(author, "relay-send", "#xShow");
  await save(author, "#xSave", "OMNI-Request-QR.png");
  const text = page.toString();
  const data = parseOriginalPage(text);
  assert.deepEqual(JSON.parse(request), data);
  assert.doesNotMatch(
    text,
    /Crew [1-4]|준비팀 [1-4]|Staff rehearsal|내부 리허설/,
  );
  assert.deepEqual(
    data.rows.map((row) => row[0]),
    ["0042", "0058", "0136"],
  );
  assert.deepEqual(data.editable, tr(["Time", "Room"], ["시각", "장소"]));
  if (check)
    assert.ok(
      page.equals(readFileSync(site + "/index.html")),
      site + " is stale. Build first, then run node demo-reply.js",
    );
  else {
    mkdirSync(site, { recursive: true });
    writeFileSync(site + "/index.html", page);
  }
  await ctx.setOffline(true);
  const inbox = await ctx.newPage();
  await inbox.goto(pathToFileURL("dist/index.html").href + "#inbox");
  await inbox.click("#riScan");
  await inbox.setInputFiles("#xrFile", root + "OMNI-Request-QR.png");
  const blank = inbox.frameLocator("#requestInbox iframe");
  await blank.locator("#field-3").waitFor();
  assert.deepEqual(
    JSON.parse(await blank.locator("#omni-review-data").textContent()),
    data,
  );
  await inbox.close();
  const guest = await ctx.newPage();
  await guest.setViewportSize({ width: 1280, height: 942 });
  await guest.goto(pathToFileURL(root + "OMNI-Review.html").href);
  await guest.waitForSelector("#field-1");
  await shot(guest, "reply-home");
  await guest.click("#next");
  await guest.fill("#field-1", "09:55");
  await guest.fill("#field-3", tr("Lab 2", "실험실 2"));
  await guest.locator("#record").focus();
  await guest.evaluate(() => scrollTo(0, 0));
  await shot(guest, "reply");
  await guest.setViewportSize({ width: 390, height: 844 });
  await guest.evaluate(() => scrollTo(0, 0));
  await shot(guest, "reply-phone");
  await guest.click("#review");
  await shot(guest, "reply-check");
  await guest.click("#returnQR");
  await guest.click("#xReveal");
  await shot(guest, "relay-reply");
  await save(guest, "#xSave", "OMNI-Reply-QR.png");
  await guest.click("#xClose");
  const bytes = await save(guest, "#download", "OMNI-Reply.json");
  await author.click("#xReturn");
  await author.setInputFiles("#xrFile", root + "OMNI-Reply-QR.png");
  await author.click("#rvStart:enabled");
  await author.click("#rvBulk");
  await author.click("#rvApply");
  assert.equal(
    await author.inputValue("#intakeRaw"),
    source.replace("09:45", "09:55").replace(room, moved),
  );
  assert.deepEqual(JSON.parse(bytes).rows, [
    {
      id: ["0058"],
      changes: [
        { field: tr("Time", "시각"), from: "09:45", to: "09:55" },
        {
          field: tr("Room", "장소"),
          from: tr("East studio", "동쪽 작업실"),
          to: tr("Lab 2", "실험실 2"),
        },
      ],
    },
  ]);
  // Reopen the working notes separately. No preloaded IDs or original.
  const review = await ctx.newPage();
  await review.goto(pathToFileURL("dist/index.html").href + "#paste");
  await review.fill("#intakeRaw", current);
  await review.click("#reviewNotes");
  await review.setInputFiles("#rvNewFile", root + "OMNI-Reply.json");
  await review.setInputFiles("#rvOldFile", root + "OMNI-Review.html");
  await review.click("#rvStart");
  await review.waitForSelector(".rvConflict");
  assert.deepEqual(
    await review.locator(".rvConflict .rvVal bdi").allTextContents(),
    ["09:45", "09:48", "09:55"],
  );
  await review.click("#rvBulk");
  await shot(review, "reply-compare");
  await review.click("#rvApply");
  assert.equal(await review.inputValue("#intakeRaw"), expected);
  await review.click("#intakeUndo");
  assert.equal(await review.inputValue("#intakeRaw"), current);
  assert.deepEqual(errors, []);
  console.log(
    site,
    page.length +
      " bytes. A " +
      bytes.length +
      " byte reply preserved the local times. Only 0058 moved to Lab 2.",
  );
  await ctx.close();
}
try {
  await run(false);
  await run(true);
} finally {
  await browser.close();
}
if (!check) {
  files["START HERE.txt"] = strToU8(
    [
      "OMNI   /   The schedule changed twice",
      "",
      "Unzip this kit first. It contains fictional workshop notes and runs offline.",
      "",
      "Try the QR exchange",
      "Open OMNI.html → Gallery → Trade edits by QR. Reveal the request and choose",
      "Try it on this screen. Edit a room, review the reply and choose Reply QR.",
      "Show it and choose Read as the sender. Check the differences before applying.",
      "To try your own scanner, choose Gallery → Inbox → Scan request,",
      "then choose en/OMNI-Request-QR.png. You can open en/Request.omni.review.json",
      "from Inbox instead. en/OMNI-Reply-QR.png carries the same two edits as the JSON reply.",
      "",
      "Try the file exchange",
      "1. Open en/OMNI-Review.html in a browser. Move to workshop 0058.",
      "   Change the time to 09:55 and the room to Lab 2. Review and save your reply.",
      "   Only the ID and the two changes travel back. en/OMNI-Reply.json is a completed example.",
      "2. Open OMNI.html. Choose Paste data. Paste the text from en/2-Current.txt.",
      "   Choose Share & review edits. Use Code as the ID.",
      "3. Choose your reply and the original en/OMNI-Review.html. Compare.",
      "   You had already moved the start to 09:48. Your teammate proposed 09:55.",
      "4. Select simple edits and apply. Compare the result with en/3-Room-only.txt.",
      "   You keep 08:50 and 09:48. The second room alone changes to Lab 2.",
      "   Undo, repeat and also choose the time to get en/4-Both-changes.txt.",
      "",
      "To send your own page, paste en/1-Original.txt into Paste data.",
      "Choose Share & review edits, then Review page. Use Code as ID. Let guests edit",
      "Time and Room, show Session read-only and leave Team out. Exclude 0220.",
      "Preview the page, save a copy and send only the HTML file to your reviewer.",
      "",
      "OMNI   /   시간표가 두 번 바뀌었어요",
      "",
      "먼저 압축을 푸세요. 모든 자료는 가상의 워크숍 메모예요. 인터넷 없이 쓸 수 있어요.",
      "",
      "QR로 주고받기",
      "OMNI.html에서 갤러리 → QR로 수정 주고받기를 선택하세요. 요청 QR을 표시하고",
      "이 화면에서 연습을 누르세요. 장소를 고치고 답장 확인 → 답장 QR을 선택하세요.",
      "QR을 표시하고 이 화면에서 답장 받기를 누르세요. 검토 후 선택한 내용만 반영해요.",
      "직접 읽으려면 갤러리 → 받은 요청 → 요청 QR 읽기에서 ko/OMNI-Request-QR.png를 여세요.",
      "받은 요청에서 ko/Request.omni.review.json을 열어도 돼요.",
      "ko/OMNI-Reply-QR.png에는 답장 JSON과 동일한 두 항목의 수정 내역이 있어요.",
      "",
      "파일로 주고받기",
      "1. ko/OMNI-Review.html을 브라우저에서 열고 두 번째 수업 0058로 이동하세요.",
      "   시각을 09:55, 장소를 실험실 2로 고친 뒤 답장을 확인하고 저장하세요.",
      "   번호와 두 항목의 변경 내역만 돌아가요. ko/OMNI-Reply.json은 완성한 예시예요.",
      "2. OMNI.html을 열고 붙여넣기에서 ko/2-Current.txt의 내용을 붙여 넣으세요.",
      "   수정 주고받기를 누르고 기준 열을 번호로 두세요.",
      "3. 저장한 답장과 보낸 원본 ko/OMNI-Review.html을 선택해 비교하세요.",
      "   나는 시각을 이미 09:48로, 동료는 09:55로 고쳤어요.",
      "4. 일반 수정 선택을 누르고 반영한 뒤 ko/3-Room-only.txt와 비교해 보세요.",
      "   시각 08:50과 09:48은 그대로고 두 번째 장소만 실험실 2로 바뀌어요.",
      "   실행 취소 후 다시 비교해 시각도 선택하면 ko/4-Both-changes.txt와 같아져요.",
      "",
      "직접 보내려면 ko/1-Original.txt를 붙여 넣고 수정 주고받기에서 검토 페이지를 고르세요.",
      "번호를 기준으로 쓰고 시각과 장소는 수정 가능, 수업은 보기만, 담당은 제외로 두세요.",
      "0220행은 빼고 미리보기로 확인하세요. 사본을 보관하고 HTML만 보내세요.",
      "",
      "Only open HTML from a trusted source. Files are plain text. A match does not prove who replied.",
      "신뢰하는 사람이 보낸 HTML만 여세요. 파일은 평문이에요. 원본 대조는 보낸 사람의 신원을 인증하지 않아요.",
      "https://github.com/nanjjang/OMNI",
    ].join("\r\n"),
  );
  writeFileSync("work/OMNI-Reply-Kit.zip", zipSync(files, { level: 9 }));
}
