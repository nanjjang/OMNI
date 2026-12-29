// Generate the public event example from real Studio exports. The tool
// card must open offline at an empty guest list even though the author has
// already added two people. All names and teams here are synthetic.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { read } from "./engine.js";
const browser = await chromium.launch();
const root = process.argv[2] || pathToFileURL("dist/index.html").href;
mkdirSync("work", { recursive: true });
const finish = async (p, id, path) => {
  const file = p.waitForEvent("download");
  await p.click("#" + id);
  await (await file).saveAs("work/" + path);
};
const personal = "#entryFields .field-text input";
try {
  for (const ko of [false, true]) {
    const suffix = ko ? "-ko" : "",
      name = "Event-Check-In" + suffix;
    const ctx = await browser.newContext({
      locale: ko ? "ko-KR" : "en-US",
      viewport: { width: 1336, height: 1000 },
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    const errors = [];
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    ctx.setDefaultTimeout(12000);
    if (root.startsWith("file:")) await ctx.setOffline(true);
    const p = await ctx.newPage();
    await p.goto(root + "#checkin");
    await p.waitForSelector(personal);
    await p.evaluate(() => document.fonts.ready);
    const guests = ko
      ? ["최윤서", "이서진", "김하늘"]
      : ["Ari Silva", "Jun Kim", "Maya Chen"];
    async function type(page, text, i) {
      await page.fill(personal, text);
      await page.locator("#entryFields .entryTiles label").nth(i).click();
      await page.mouse.move(1, 1);
    }
    for (let i = 0; i < 2; i++) {
      await type(p, guests[i], 2 - i);
      await p.click("#entrySave");
    }
    await type(p, guests[2], 0);
    await p.locator("#entryActionTitle").focus();
    await p.evaluate(() => {
      document.activeElement.blur();
      scrollTo(0, 0);
    });
    await p.screenshot({
      path: "work/checkin" + suffix + ".png",
      animations: "disabled",
    });
    await p.click("#shareForm");
    await p.click("#showCard");
    await finish(p, "cardSave", name + ".omni.png");
    await p.keyboard.press("Escape");
    await finish(p, "confirm", name + ".html");
    const exported = readFileSync("work/" + name + ".html", "utf8");
    const data = exported.match(
      /<script type="application\/json" id="seed"[\s\S]*?<\/script>/,
    )[0];
    assert(!guests.some((n) => decodeURIComponent(data).includes(n)));
    await p.click("#entrySave");
    assert.equal(read(await p.inputValue("#raw")).rows[2][2], "A-003");
    await p.click("#lastPass");
    await finish(p, "savePass", "Sample-Pass" + suffix + ".png");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({
      path: "work/pass-phone" + suffix + ".png",
      animations: "disabled",
    });
    const studio = await ctx.newPage();
    await studio.goto(root);
    await ctx.setOffline(true);
    const open = studio.waitForEvent("filechooser");
    await studio.click("#open");
    await (await open).setFiles("work/" + name + ".omni.png");
    await studio.waitForSelector("#cardDetails:visible");
    const decoded = JSON.parse(await studio.textContent("#cardData"));
    assert(!guests.some((n) => JSON.stringify(decoded).includes(n)));
    assert.equal(decoded.form.fields[2].first, "A-001");
    const popup = ctx.waitForEvent("page");
    await studio.click("#cardRun");
    const fromCard = await popup;
    const portable = await ctx.newPage();
    await portable.goto(pathToFileURL("work/" + name + ".html").href);
    for (const tab of [fromCard, portable]) {
      await tab.bringToFront();
      await tab.setViewportSize({ width: 375, height: 844 });
      await tab.waitForSelector(personal);
      assert.equal(await tab.inputValue(personal), "");
      assert.equal(await tab.inputValue("#raw"), "");
      await type(tab, ko ? "배하진" : "Sami", 3);
      await tab.click("#entrySave");
      assert.equal(await tab.innerText("#entryOutput .printCode"), "A-001");
      assert.equal(
        await tab.innerText("#entryOutput .printDetail"),
        ko ? "운영" : "OPERATIONS",
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      name,
      "A blank tool from both HTML and QR issued a fresh A-001 offline. The separate pass belongs to A-003.",
    );
    await ctx.close();
  }
} finally {
  await browser.close();
}
