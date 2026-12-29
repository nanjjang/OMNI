// Compare independent CP949 fixtures with the actual UI, batch writer and
// portable runtimes. A failed import must leave the current work intact.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
const browserType = { chromium, firefox, webkit }[
  process.argv[2] || "chromium"
];
const browser = await browserType.launch();
const base = process.argv[3] || pathToFileURL("dist/index.html").href;
const legacy = Buffer.from(
  "b9f8c8a32cb5b5bdc32cc0ccb8a70d0a303030372cb4ebb1b82cb1e88c630d0a303130322cbacebbea2cc0ccc164",
  "hex",
);
const revision = Buffer.from(
  "b9f8c8a32cb5b5bdc32cc0ccb8a70a303130322cbcf6bff82cc0ccc1640a303030372cb4ebb1b82cb1e88c63",
  "hex",
);
const csv = (buffer, name = "전국 배송지.csv") => ({
  name,
  mimeType: "text/csv",
  buffer,
});
const expected = ["0007 / 김똠 · 대구", "0102 / 이햏 · 부산"];
mkdirSync("work", { recursive: true });
try {
  const c = await browser.newContext({
    locale: "ko-KR",
    viewport: { width: 1280, height: 830 },
  });
  c.setDefaultTimeout(8000);
  const errors = [];
  c.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const p = await c.newPage();
  await p.goto(base);
  const upload = async (page, buffer) => {
    const chooser = page.waitForEvent("filechooser");
    await page.click("#open");
    await (await chooser).setFiles(csv(buffer));
  };
  const choose = async (page, codec) => {
    await page.click('#encodingChoices button[value="' + codec + '"]');
    await page.click("#encodingApply");
  };
  await p.click("#rawView");
  await p.fill("#raw", "ID,Note\n008,Do not erase");
  await p.fill("#rule", "{{ID}} / {{Note}}");
  // An invalid trail byte lies well beyond a readable prefix.
  await upload(
    p,
    Buffer.concat([
      legacy,
      Buffer.from("\r\n1234,Main," + "A".repeat(5100)),
      Buffer.from([0xc8]),
    ]),
  );
  await choose(p, "cp949");
  await p.waitForSelector("#encodingStatus.failed");
  await p.keyboard.press("Escape");
  assert.equal(await p.innerText("#out"), "008 / Do not erase");
  await upload(p, legacy);
  await p.waitForSelector('#encodingChoices button[value="cp949"]');
  assert.match(
    await p.innerText('#encodingChoices button[value="cp949"]'),
    /김똠/,
  );
  if (browserType === chromium) {
    const scan = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
    );
    await p.screenshot({ path: "work/encoding-ko.png" });
  }
  await choose(p, "cp949");
  await p.fill("#rule", "{{번호}} / {{이름}} · {{도시}}");
  assert.equal(await p.innerText("#out"), expected.join("\n"));
  await p.click("#compare");
  await p.setInputFiles("#rightFile", csv(revision));
  await choose(p, "cp949");
  await p.waitForSelector("#changes td");
  assert.deepEqual(
    await p.locator("#changes td:not(.diffDecision)").allTextContents(),
    ["0102", "변경", "도시", "부산", "수원"],
  );
  await p.keyboard.press("Escape");
  const save = async (id, path) => {
    const event = p.waitForEvent("download");
    await p.click(id);
    await (await event).saveAs(path);
  };
  await p.click("#pack");
  await save("#nodeTool", "work/encoded-tool.mjs");
  await p.click("#pack");
  await save("#confirm", "work/encoded-tool.html");
  assert.equal(
    execFileSync(
      process.execPath,
      ["work/encoded-tool.mjs", "--encoding", "cp949", "txt"],
      { input: legacy, encoding: "utf8" },
    ),
    expected.join("\n"),
  );
  await p.click("#batchOpen");
  await p.setInputFiles("#batchFiles", [
    csv(legacy),
    csv(Buffer.from("번호,도시,이름\n0013,파리,김별"), "유니코드.csv"),
    csv(revision, "배송지 변경.csv"),
    csv(
      Buffer.from("\ufeff번호,도시,이름\n0203,도쿄,가을", "utf16le"),
      "엑셀.csv",
    ),
  ]);
  await p.selectOption("#batchFormat", "json");
  await p.check("#applyRecipe");
  const download = p.waitForEvent("download");
  await p.click("#runBatch");
  await p.check("#encodingRest");
  await choose(p, "cp949");
  const zip = unzipSync(readFileSync(await (await download).path()));
  const report = JSON.parse(strFromU8(zip["report.json"]));
  assert.deepEqual(
    report.map((i) => i.encoding),
    ["cp949", "utf-8", "cp949", "utf-16le"],
  );
  assert.deepEqual(
    report.map((i) =>
      JSON.parse(strFromU8(zip[i.output])).map((row) => Object.values(row)[0]),
    ),
    [
      expected,
      ["0013 / 김별 · 파리"],
      ["0102 / 이햏 · 수원", expected[0]],
      ["0203 / 가을 · 도쿄"],
    ],
  );
  await c.setOffline(true);
  const q = await c.newPage();
  await q.setViewportSize({ width: 340, height: 770 });
  await q.goto(pathToFileURL("work/encoded-tool.html").href);
  await q.click("#night");
  await upload(q, legacy);
  await q.waitForSelector('#encodingChoices button[value="cp949"]');
  assert.ok(
    await q.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        ["encodingChoices", "encodingDialog"].every((id) => {
          const el = document.getElementById(id);
          return el.scrollWidth <= el.clientWidth;
        }),
    ),
  );
  if (browserType === chromium)
    await q.screenshot({ path: "work/encoding-narrow.png" });
  await choose(q, "cp949");
  await q.waitForSelector("#changeEncoding");
  assert.equal(await q.innerText("#out"), expected.join("\n"));
  // Some valid UTF-8 is also plausible Windows text. Only the owner decides.
  await upload(q, Buffer.from("번호,도시,이름\n001,Montréal,Álvaro"));
  await q.click("#changeEncoding");
  await q.keyboard.press("Escape");
  assert.equal(await q.innerText("#out"), "001 / Álvaro · Montréal");
  assert.deepEqual(errors, []);
  console.log(
    browserType.name(),
    "preserved Korean names and changed cities, cancelled a corrupt import, kept mixed encodings separate, replayed HTML and Node tools.",
  );
} finally {
  await browser.close();
}
