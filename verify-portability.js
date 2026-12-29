import { chromium, firefox, webkit } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

// Standalone file URLs, browser-serialized markup, clipboard access and
// XML parsing all vary between engines. Exercise the real handoff twice.
mkdirSync("work", { recursive: true });
execFileSync("python", ["test/media.py", "prepare"]);
const base = pathToFileURL("dist/index.html").href;
const selected = process.argv.slice(2);
for (const engine of [chromium, firefox, webkit]) {
  if (selected.length && !selected.includes(engine.name())) continue;
  const browser = await engine.launch();
  try {
    const ctx = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1240, height: 850 },
    });
    const errors = [],
      remote = [];
    ctx.on("page", (page) =>
      page.on("pageerror", (e) => errors.push(e.message)),
    );
    ctx.on("request", (req) => {
      if (/^https?:/.test(req.url())) remote.push(req.url());
    });
    ctx.setDefaultTimeout(12000);
    const p = await ctx.newPage();
    await p.goto(base + "#routes");
    await p.click('#choices [data-key="To"]');
    assert.match(await p.innerText("#out"), /0003 → Paris/);
    await p.click("#pack");
    await p.fill("#toolTitle", "배송 · 出荷 & delivery");
    await p.click("#shareLink");
    const { hash } = new URL(await p.inputValue("#manualLink"));
    const save = p.waitForEvent("download");
    await p.click("#confirm");
    const path = "work/handoff-" + engine.name() + ".html";
    await (await save).saveAs(path);
    for (const link of [base + hash, pathToFileURL(path).href]) {
      const recipient = await ctx.newPage();
      await recipient.setViewportSize({ width: 375, height: 790 });
      await recipient.goto(link);
      await recipient.fill(
        "#raw",
        "To,Order,From\n부산,00009,서울\nParis,00012,Berlin",
      );
      assert.equal(
        (await recipient.innerText("#out")).replaceAll("\r", ""),
        "00009 → 부산\n00012 → Paris",
      );
      assert.ok(
        await recipient.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Shared tool overflows the mobile viewport",
      );
      await recipient.close();
    }
    const pieces = await ctx.newPage();
    await pieces.goto(base + "#pieces");
    await pieces
      .locator("#pieceTokens button")
      .filter({ hasText: "NAVY" })
      .click();
    await pieces.locator('#pieceChoices input[value="part:-1:-"]').check();
    await pieces.selectOption("#piecePost", "lower");
    await pieces.click("#pieceApply");
    assert.equal(
      (await pieces.innerText("#out")).replaceAll("\r", ""),
      "navy\nwhite\nxl\nink\noak",
    );
    await pieces.close();
    const fresh = await ctx.newPage();
    await fresh.goto(base);
    const chooser = fresh.waitForEvent("filechooser");
    await fresh.click("#open");
    await (await chooser).setFiles("work/multiple.xlsx");
    await fresh
      .locator("#worksheetList button")
      .filter({ hasText: "배송 12월" })
      .click();
    await fresh.waitForFunction(() =>
      document.getElementById("book").textContent.includes("배송 12월"),
    );
    await fresh.fill("#rule", "{{ID}} / {{City}}");
    assert.equal(
      (await fresh.innerText("#out")).replaceAll("\r", ""),
      "00042 / 인천\n00074 / 서울",
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);
    console.log(
      engine.name(),
      browser.version(),
      "shared URL and downloaded HTML replayed reordered Korean records offline, chained part selection and padded worksheet IDs preserved",
    );
  } finally {
    await browser.close();
  }
}
