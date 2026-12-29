import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

mkdirSync("work", { recursive: true });
const browser = await chromium.launch();
const base = pathToFileURL("dist/index.html").href;
try {
  const ctx = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1340, height: 940 },
  });
  const errors = [],
    outbound = [];
  ctx.on("request", (req) => {
    if (/^https?:/.test(req.url())) outbound.push(req.url());
  });
  ctx.on("page", (page) =>
    page.on("pageerror", (error) => errors.push(error.message)),
  );
  ctx.setDefaultTimeout(7000);
  const source = await ctx.newPage();
  const save = async (page, selector, out) => {
    const d = page.waitForEvent("download");
    await page.click(selector);
    await (await d).saveAs("work/" + out);
  };
  await source.goto(base + "#badges");
  await source.click("#layoutClose");
  await source.click("#rawView");
  await source.fill(
    "#raw",
    "Name,Team,City,Code\nPRIVATE-CARD-703,Design,Oslo,A-404",
  );
  await source.click("#pack");
  await source.fill("#toolTitle", "Visitor badges");
  await source.click("#shareLink");
  const plain = await source.inputValue("#manualLink");
  const decode = (link) =>
    JSON.parse(Buffer.from(new URL(link).hash.split(".")[1], "base64url"));
  assert.ok(!Object.hasOwn(decode(plain), "layout"));
  await source.check("#includeLayout");
  assert.ok(
    await source.isHidden("#manualLink"),
    "Old link must not survive a change in layout consent",
  );
  await source.click("#shareLink");
  const link = await source.inputValue("#manualLink");
  assert.ok(!JSON.stringify(decode(link)).includes("PRIVATE-CARD-703"));
  await save(source, "#confirm", "Visitor-Badges.html");
  assert.ok(
    !readFileSync("work/Visitor-Badges.html", "utf8").includes(
      "PRIVATE-CARD-703",
    ),
  );
  const recipient = await ctx.newPage();
  await recipient.goto(base + new URL(link).hash);
  await recipient.fill("#raw", "Code,Name,Team,City\nG-23,박지우,Design,대구");
  await recipient.click("#printCards");
  assert.equal(await recipient.innerText(".printTitle"), "박지우");
  assert.equal(await recipient.innerText(".printCode"), "G-23");
  assert.equal(await recipient.inputValue("#cardQr"), "Pass");
  await recipient.close();

  // Reopen the downloaded app with no network. A late bad row must never
  // produce a partial sheet, even when the first card fits.
  const p = await ctx.newPage();
  await ctx.setOffline(true);
  await p.goto(pathToFileURL("work/Visitor-Badges.html").href);
  const rows = [
    "Code,Name,Team,City,Internal",
    ...Array.from({ length: 25 }, (_, i) => {
      const n = i + 1;
      const code = (n % 2 === 0 ? "입장-" : "") + String(n).padStart(5, "0");
      const name =
        n === 1 || n === 25
          ? "PRIVATE-OMITTED"
          : n === 2
            ? "김하늘"
            : n === 4
              ? "<b>Ren</b>"
              : "Guest " + n;
      return [code, name, "Studio", "서울", "PRIVATE-RAW-932"].join(",");
    }),
  ];
  const downloads = [];
  p.on("download", (d) => downloads.push(d));
  const invalid = [...rows];
  invalid[23] = "00023," + "W".repeat(340) + ",Studio,Oslo,A";
  await p.fill("#raw", invalid.join("\n"));
  await p.click("#printCards");
  await p.click("#saveSheets");
  await p.waitForFunction(() =>
    document.querySelector("#layoutStatus").textContent.startsWith("Row 23"),
  );
  assert.equal(downloads.length, 0);
  await p.click("#layoutClose");
  await p.fill("#raw", rows.join("\n"));
  await p.click("#printCards");
  await p.fill("#cardFirst", "2");
  await p.fill("#cardLast", "24");
  await p.fill("#cardHeading", "오픈 스튜디오 / VISITOR");
  // Capture the same DOM and @page rules passed to the OS print command,
  // without opening a native print prompt on the host.
  await p.evaluate(() => {
    window.print = () => {
      document.body.dataset.printRequested = "true";
    };
  });
  await p.click("#printSheets");
  await p.waitForSelector('body[data-print-requested="true"]');
  await p.pdf({
    path: "work/print-studio.pdf",
    preferCSSPageSize: true,
    printBackground: true,
  });
  await p.click('[data-style="compact"]');
  await p.selectOption("#cardPaper", "Letter");
  await p.click('[data-color="jade"]');
  await save(p, "#saveSheets", "print-sheet.html");
  const output = readFileSync("work/print-sheet.html", "utf8");
  assert.ok(
    !output.includes("PRIVATE-RAW-932") && !output.includes("PRIVATE-OMITTED"),
  );
  const sheet = await ctx.newPage();
  await sheet.goto(pathToFileURL("work/print-sheet.html").href);
  await sheet.evaluate(() => document.fonts.ready);
  assert.equal(await sheet.locator("script").count(), 0);
  assert.equal(
    await sheet.locator(".printTitle").nth(2).innerText(),
    "<b>Ren</b>",
  );
  await sheet.pdf({
    path: "work/print-sheet.pdf",
    preferCSSPageSize: true,
    printBackground: true,
  });
  assert.deepEqual(outbound, []);
  assert.deepEqual(errors, []);
  execFileSync("python", ["test/print.py"], { stdio: "inherit" });
} finally {
  await browser.close();
}
