import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  for (const [width, locale] of [
    [1440, "en"],
    [1280, "ko-KR"],
    [375, "ko-KR"],
    [320, "en"],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(pathToFileURL("dist/index.html").href);
    await page.evaluate(() => document.fonts.ready);
    if (width === 375 || width === 1280) await page.click("#night");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Page overflow at " + width,
    );
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
    );
    // The visible desktop paste shortcut needs contrast in dark mode.
    if (width === 1280) {
      await context.close();
      continue;
    }
    await page.focus("#sheet");
    await page.keyboard.press("ArrowDown");
    assert.match(await page.innerText("#index"), /^2 /);
    const value = await page.inputValue("#example");
    assert.ok((await page.innerText("#out")).includes(value));
    await page.click("#editRow");
    const first = page.locator("#recordFields textarea").first();
    await first.fill("홍,길동");
    await page.click("#recordSave");
    assert.match(await page.innerText("#out"), /홍,길동/);
    await page.keyboard.press("Control+k");
    await page.fill("#query", width === 375 ? "검사" : "Inspect");
    await page.keyboard.press("Enter");
    assert.ok(await page.isVisible("#audit"));
    await page.keyboard.press("Escape");
    await page.click("#expand");
    assert.ok((await page.innerText("#full")).includes("홍,길동"));
    await page.keyboard.press("Escape");
    await page.click("#recipes");
    await page.keyboard.press("Escape");
    if (width !== 375) {
      await page.click("#extract");
      await page.fill(
        "#lines",
        "<001> to Seoul.\n<0045> to New York.\nbad line",
      );
      for (const [start, end] of [
        [1, 4],
        [9, 14],
      ]) {
        await page
          .locator("#selectionLine")
          .evaluate((el, r) => el.setSelectionRange(...r), [start, end]);
        await page.click("#mark");
      }
      assert.ok(await page.isDisabled("#useRows"));
      await page.click("#problemLines button");
      const selection = await page
        .locator("#lines")
        .evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd));
      assert.equal(
        selection,
        "bad line",
        "Correction must select the exact rejected line.",
      );
      await page.keyboard.insertText("<006> to Busan.");
      assert.ok(await page.isEnabled("#useRows"));
      const fits = await page
        .locator("#extractDialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth);
      assert.ok(fits, "Keep the extraction controls within the dialog");
      await page.locator("#lineTags input").first().fill("ID");
      await page.locator("#lineTags input").last().fill("City");
      page.once("dialog", (d) => d.accept());
      await page.click("#useRows");
      await page.selectOption("#format", "json");
      assert.deepEqual(JSON.parse(await page.innerText("#out")), [
        { ID: "001", City: "Seoul" },
        { ID: "0045", City: "New York" },
        { ID: "006", City: "Busan" },
      ]);
    }
    await context.close();
  }
  console.log(
    "Verified keyboard selection, quoted edits, command search, accessible contrast and responsive layouts.",
  );
} finally {
  await browser.close();
}
