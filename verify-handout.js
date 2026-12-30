// This is also the source of the printable demo. Reopen the actual HTML
// download offline, print that document, then decode the resulting pages
// independently of the browser using Poppler and ZXing.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { parseOriginalPage } from "./review-page-data.js";

const dir = "work/handout/";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const errors = [];
async function run(lang, many = false) {
  const ko = lang === "ko",
    name = many ? "training" : lang;
  const ctx = await browser.newContext({
    locale: ko ? "ko-KR" : "en-US",
    viewport: many ? { width: 390, height: 844 } : { width: 1376, height: 965 },
    reducedMotion: "reduce",
    colorScheme: many ? "dark" : "light",
    offline: true,
  });
  ctx.setDefaultTimeout(8400);
  ctx.on("request", (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url());
  });
  ctx.on("page", (p) => p.on("pageerror", (err) => errors.push(err.message)));
  const p = await ctx.newPage();
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 160));
  });
  await p.goto(pathToFileURL("dist/index.html").href + (many ? "" : "#reply"));
  const rows = Array.from({ length: 226 }, (_, i) => [
    String(i + 101).padStart(6, "0"),
    "Seating " + (30 * i + 7) + " · 北",
  ]);
  if (many) {
    await p.click("#rawView");
    await p.fill(
      "#raw",
      "ID,Room,Internal\n" +
        rows.map((r) => r.join(",") + ",staff-only-93").join("\n"),
    );
    await p.click("#reviewTable");
    await p.selectOption('.rmRole select[aria-label="Room"]', "edit");
    await p.fill("#rmTitle", "<b>Desk & Center</b> " + "title ".repeat(12));
    await p.fill("#rmNote", "private delivery note");
  }
  await p.click("#rvPreview");
  await p.click("#rmCode");
  await p.click("#xReveal");
  await p.click("#xPrint");
  await p.waitForSelector("#xpPrint:enabled");
  const preview = p.frameLocator("#xpFrame");
  if (many) {
    assert.match(
      await preview.locator("h1").first().textContent(),
      /^<b>Desk & Center<\/b>/,
    );
    assert.ok(
      (await preview.locator("article").count()) > 1,
      "use a real page break",
    );
    await p.selectOption("#xpSize", "Letter");
    await p.uncheck("#xpTitle");
    await p.uncheck("#xpLink");
    await p.waitForSelector("#xpPrint:enabled");
    await preview.locator("article.letter").first().waitFor();
    assert.equal(await preview.locator("a").count(), 0);
    assert.doesNotMatch(
      await preview.locator("body").innerText(),
      /Desk & Center|Internal|staff-only-93|private delivery/,
    );
  } else {
    assert.equal(
      await preview.locator("a").getAttribute("href"),
      "https://nanjjang.github.io/OMNI/#inbox",
    );
  }
  await p.mouse.move(0, 0);
  await p.screenshot({ path: dir + name + "-editor.png" });
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#xpSave"),
  ]);
  const path = dir + name + ".html";
  await file.saveAs(path);
  await p.click("#xpClose");
  await p.waitForSelector("#xpSheet", { state: "hidden" });
  const html = readFileSync(path, "utf8");
  assert.doesNotMatch(
    html,
    /<script\b|staff-only-93|Staff rehearsal|내부 리허설|준비팀 \d|Crew [1-4]/i,
  );
  const proof = await ctx.newPage();
  await proof.goto(pathToFileURL(path).href);
  await proof.evaluate(() => document.fonts.ready);
  const pages = await proof.locator("article").count();
  assert.deepEqual(
    await proof
      .locator("figure")
      .evaluateAll((nodes) =>
        nodes
          .filter(
            (n) =>
              n.getBoundingClientRect().bottom >
                n.closest(".sheet").getBoundingClientRect().bottom ||
              n.scrollWidth > n.clientWidth + 2,
          )
          .map((n) => n.innerText),
      ),
    [],
  );
  await proof.pdf({
    path: dir + name + ".pdf",
    preferCSSPageSize: true,
    printBackground: !many,
    tagged: true,
  });
  const expected = many
    ? { rows, keys: ["ID", "Room"], editable: ["Room"] }
    : parseOriginalPage(
        readFileSync("docs/reply" + (ko ? "-ko" : "") + "/index.html", "utf8"),
      );
  writeFileSync(
    dir + name + ".json",
    JSON.stringify({
      expected,
      pages,
      link: !many,
      paper: many ? "Letter" : "A4",
    }),
  );
  console.log(
    name,
    pages,
    "page(s)",
    await proof.locator("figure").count(),
    "data codes",
  );
  await ctx.close();
}
try {
  await run("en");
  await run("ko");
  await run("en", true);
  execFileSync("python", ["test/request-print.py"], { stdio: "inherit" });
  for (const name of ["en", "ko", "training"]) await reopen(name);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
async function reopen(name) {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    locale: "en-US",
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(pathToFileURL("dist/index.html").href + "#inbox");
  await p.click("#riScan");
  const { pages, expected } = JSON.parse(readFileSync(dir + name + ".json"));
  // The pages arrive as uncropped screenshots, starting with the last page.
  const files = Array.from(
    { length: pages },
    (_, i) => dir + name + "-" + (pages - i) + ".png",
  );
  await p.setInputFiles("#xrFile", files);
  const frame = p.frameLocator("#requestInbox iframe");
  await frame.locator("#title").waitFor();
  const result = JSON.parse(
    await frame.locator("#omni-review-data").textContent(),
  );
  for (const k of Object.keys(expected))
    assert.deepEqual(result[k], expected[k]);
  await p.close();
}
