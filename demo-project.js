// Build the offline exercise from the same two-sheet workflow as the live
// example. A saved project must replay identically outside the browser.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { zipSync, strToU8 } from "fflate";
const local = pathToFileURL("dist/index.html").href;
const url = process.argv.find((a) => /^https?:/.test(a)) || local;
const dir = "work/project-demo/";
mkdirSync(dir, { recursive: true });
const project = "examples/Pickup.omni.json",
  book = "examples/OMNI-Dispatch.xlsx";
const files = {
  "OMNI.html": readFileSync("dist/index.html"),
  "omni-cli.mjs": readFileSync("dist/omni-cli.mjs"),
  "Pickup.omni.json": readFileSync(project),
  "OMNI-Dispatch.xlsx": readFileSync(book),
  "LICENSE.txt": readFileSync("LICENSE"),
  "NOTICE.txt": readFileSync("NOTICE"),
};
const cli = execFileSync(process.execPath, [
  "dist/omni-cli.mjs",
  "replay",
  project,
]);
const browser = await chromium.launch();
try {
  const errors = [];
  for (const ko of [false, true]) {
    const ctx = await browser.newContext({
      locale: ko ? "ko-KR" : "en-US",
      colorScheme: "light",
      viewport: { width: 1360, height: 930 },
      offline: url === local,
      reducedMotion: "reduce",
    });
    ctx.setDefaultTimeout(13000);
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    const p = await ctx.newPage();
    const save = async (page, id, name) => {
      const d = page.waitForEvent("download");
      await page.click(id);
      await (await d).saveAs(dir + name);
      return readFileSync(dir + name);
    };
    if (!ko) {
      await p.goto(url + "#origin");
      await p.waitForSelector("#valueDetails[open]");
      await p.keyboard.press("Escape");
      await p.click("#workButton");
      await p.fill("#workName", "Morning pickup");
      const actual = await save(p, "#workConfirm", "From Studio.omni.json");
      assert.deepEqual(
        JSON.parse(actual),
        JSON.parse(files["Pickup.omni.json"]),
      );
    }
    if (!ko) await p.goto("about:blank");
    await p.goto(url + "#project");
    await p.waitForSelector(".recordFields dd");
    await p.evaluate(() => document.fonts.ready);
    await p.mouse.move(0, 0);
    const shot = (name) =>
      p
        .locator("#workDialog")
        .screenshot({ path: "work/" + name + (ko ? "-ko" : "") + ".png" });
    const checkOrder = async () =>
      assert.deepEqual(await p.locator(".recordFields dd").allTextContents(), [
        "0460",
        "#0004 / 부산",
        "09:00 to 10:00",
        "North hall, first floor",
      ]);
    await checkOrder();
    await shot("project");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("project-phone");
    await p.click("#workNext");
    await p.click('[data-record="reference"]');
    assert.deepEqual(await p.locator(".recordFields dd").allTextContents(), [
      "B3",
      "Europe",
      "10:30 to 11:30",
      "West entrance, third floor",
    ]);
    await p.click("#workSaved");
    await p.click('[data-record="result"]');
    await checkOrder();
    await p.click("#workResume");
    const saved = await save(p, "#download", "Expected.csv");
    assert.deepEqual(saved, cli);
    files["Expected.csv"] = saved;
    await p.click("#workButton");
    await p.setInputFiles("#workExcel", book);
    await p.waitForSelector("#workConnect", { state: "hidden" });
    await p.click("#workCancel");
    await p.click("#copyBook");
    await p.click("#wbAdd");
    await p.fill("#wbNew", "Morning");
    await p.check("#wbConsent");
    files["With results.xlsx"] = await save(
      p,
      "#wbSave:enabled",
      "With results.xlsx",
    );
    await ctx.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
files["START HERE.txt"] = strToU8(
  [
    "OMNI   /   Morning pickup",
    "",
    "Extract the folder. Open OMNI.html in a browser and use Open file to load Pickup.omni.json.",
    "Record 10 shows order 0460 with the label #0004 / 부산 and pickup at 09:00.",
    "Choose Reference. Move forward one record. The collection point moves to the west entrance.",
    "Go back to 10, choose Result and open the project. Download and compare with Expected.csv.",
    "",
    "Want the original formatting? Click Morning pickup above the headline, choose Reconnect,",
    "then select OMNI-Dispatch.xlsx. Close the dialog. In the output area choose the workbook",
    "copy option, add a separate sheet named Morning and save. Compare it with With results.xlsx.",
    "Only make a copy of a workbook you trust. Hidden sheets can travel with it.",
    "",
    "Node.js 22+ lets you get the same result without a browser. Use a new output filename.",
    "node omni-cli.mjs replay Pickup.omni.json csv Mine.csv",
    "",
    "Your .omni.json file contains source text and the full linked table in plain text.",
    "Use synthetic data to practice. Keep real projects private. Files in this kit use mock data.",
    "",
    "OMNI   /   아침 주문 수령",
    "",
    "압축을 풀고 OMNI.html을 브라우저에서 연 뒤 파일 열기로 Pickup.omni.json을 고르세요.",
    "10번째 주문은 0460, 라벨은 #0004 / 부산, 수령 시작 시각은 09:00이에요.",
    "참조를 누르고 다음 행으로 가면 서쪽 입구로 바뀌어요. 10행으로 돌아온 뒤 결과를 누르세요.",
    "프로젝트를 열고 저장한 CSV를 Expected.csv와 비교하세요.",
    "",
    "서식이 필요하면 상단의 Morning pickup을 누르고 다시 연결에서 OMNI-Dispatch.xlsx를 고르세요.",
    "창을 닫고 결과 영역에서 원본 서식으로 사본 저장을 선택하세요. Morning 시트를 추가해 With results.xlsx와 비교하세요.",
    "사본에 숨긴 시트도 포함될 수 있으니 신뢰하는 파일만 사용하세요.",
    "",
    "프로젝트에는 원문과 연결된 표 전체가 평문으로 들어가요. 실제 프로젝트는 비공개로 보관하세요.",
    "이 실습에는 예시 데이터만 들어 있어요.",
    "",
    "https://github.com/nanjjang/OMNI",
  ].join("\r\n"),
);
writeFileSync("work/OMNI-Project-Kit.zip", zipSync(files, { level: 9 }));
console.log(
  "Orders 0460 and 0498 show the right collection points. The saved Studio project replays exactly in the CLI and on a phone viewport in both languages.",
);
