import { chromium } from "playwright";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const server = createServer((req, res) => {
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.end(
    "<textarea>City,ID\nSeoul,001\nBusan,002</textarea><textarea>City,ID\nSeoul,001\nBusan,002</textarea>",
  );
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const path = resolve("work/extension-test");
cpSync("dist/extension", path, { recursive: true });
const manifest = JSON.parse(readFileSync(path + "/manifest.json"));
assert.ok(!manifest.host_permissions);
// chrome.action.openPopup does not simulate a user gesture and cannot grant activeTab.
// Only the isolated test copy may read the ephemeral loopback fixture.
manifest.host_permissions = ["http://127.0.0.1/*"];
writeFileSync(path + "/manifest.json", JSON.stringify(manifest));
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
});
try {
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 5000 }));
  const ui = await ctx.newPage();
  await ui.goto(worker.url().replace("worker.js", "popup.html"));
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port);
  const field = page.locator("textarea").first();
  await field.selectText();
  async function transform() {
    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        await worker.evaluate(() => chrome.action.openPopup());
        break;
      } catch (e) {
        if (attempt === 9) throw e;
        await ui.waitForTimeout(100);
      }
    }
    await ui.waitForFunction(
      () =>
        chrome.extension
          .getViews({ type: "popup" })[0]
          ?.document.querySelector("#selectionStatus")?.textContent,
      null,
      { timeout: 5000 },
    );
    return ui.evaluate(() => {
      const w = chrome.extension.getViews({ type: "popup" })[0];
      const rule = w.document.getElementById("rule");
      rule.value = "{{ID}} — {{City}}";
      rule.dispatchEvent(new w.Event("input"));
      return w.document.getElementById("out").textContent;
    });
  }
  async function replace() {
    await ui.evaluate(() =>
      chrome.extension
        .getViews({ type: "popup" })[0]
        .document.getElementById("replace")
        .click(),
    );
    await ui.waitForFunction(
      () =>
        chrome.extension
          .getViews({ type: "popup" })[0]
          ?.document.getElementById("replace").disabled,
      null,
      { timeout: 3000 },
    );
  }
  const expected = "001 — Seoul\n002 — Busan";
  assert.equal(await transform(), expected);
  const layout = await ui.evaluate(() => {
    const popup = chrome.extension.getViews({ type: "popup" })[0];
    const rect = (sel) =>
      popup.document.querySelector(sel).getBoundingClientRect();
    return {
      menuBottom: rect("header nav").bottom,
      statusTop: rect("#selectionStatus").top,
      resultTop: rect("#out").top,
    };
  });
  assert.ok(
    layout.menuBottom <= layout.statusTop && layout.resultTop < 550,
    JSON.stringify(layout),
  );
  await replace();
  assert.equal(await field.inputValue(), expected);
  await ui.evaluate(() =>
    chrome.extension.getViews({ type: "popup" })[0].close(),
  );
  await field.evaluate((el) => {
    el.value = "City,ID\nSeoul,001\nBusan,002";
    el.select();
  });
  assert.equal(await transform(), expected);
  await field.evaluate((el) => {
    el.value = "New draft";
    el.select();
  });
  await replace();
  assert.equal(await field.inputValue(), "New draft");
  await ui.evaluate(() =>
    chrome.extension.getViews({ type: "popup" })[0].close(),
  );
  await field.evaluate((el) => {
    el.value = "City,ID\nSeoul,001\nBusan,002";
    el.select();
  });
  assert.equal(await transform(), expected);
  const other = page.locator("textarea").last();
  await other.selectText();
  await replace();
  assert.equal(
    await other.inputValue(),
    "City,ID\nSeoul,001\nBusan,002",
    "An identical selection in a different field must not be overwritten",
  );
  console.log(
    "Isolated extension popup transformed the table and refused a stale selection.",
  );
} finally {
  await ctx.close();
  server.close();
}
