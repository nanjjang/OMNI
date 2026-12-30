// Capture real offline screens while following the search exercise in the guide.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const url = process.argv[2] || pathToFileURL("dist/index.html").href;
try {
  for (const ko of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      locale: ko ? "ko-KR" : "en-US",
      reducedMotion: "reduce",
      offline: url.startsWith("file:"),
      colorScheme: "light",
    });
    const shot = async (name, el = page) => {
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.fonts.ready);
      await el.screenshot({
        path: "work/" + name + (ko ? "-ko" : "") + ".png",
        animations: "disabled",
      });
    };
    page.setDefaultTimeout(9800);
    await page.goto(url);
    await page.click("#focusStudio");
    await shot("focus");
    await page.click("#focusStudio");
    await page.click(ko ? '[data-sample="2"]' : '[data-sample="0"]');
    await page.fill("#example", ko ? "김하늘 (0021)" : "Maya Chen (D-042)");
    assert.ok(
      (await page.innerText("#out")).includes(
        ko ? "박지우 (0022)" : "Alex Kim (R-018)",
      ),
    );
    await page.goto("about:blank");
    await page.goto(url + "#project");
    await page.click("#workResume");
    await page.click("#focusStudio");
    await page.selectOption("#switchField", "Collection point");
    await page.click("#livePrevious");
    await page.keyboard.press("Control+k");
    await page.fill("#query", "@north");
    await page.waitForSelector('#matches [aria-selected="true"]');
    await shot("search", page.locator("#commands"));
    await page.fill("#query", "@north 부산");
    await page.waitForFunction(
      () => document.querySelectorAll('[data-kind="record"]').length === 1,
    );
    await page.keyboard.press("Enter");
    const value = "North hall, first floor";
    assert.equal(await page.textContent("[data-found]"), value);
    assert.equal(await page.textContent("#liveValue"), value);
    assert.match(await page.innerText("#index"), /^10 /);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("focus-pickup");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("#go-editor");
    await page.waitForSelector("#peekValue");
    assert.equal(await page.textContent("#peekValue"), value);
    await shot("phone-editor");
    await page.click("#go-result");
    await page.waitForFunction(() => {
      const box = document.getElementById("resultCells");
      const b = box.getBoundingClientRect(),
        r = box
          .querySelector('button[data-row="9"][data-col="3"]')
          .getBoundingClientRect();
      return (
        r.top >= b.top - 1 &&
        r.bottom <= b.bottom + 1 &&
        r.bottom <=
          document.getElementById("studioNav").getBoundingClientRect().top
      );
    });
    await shot("phone-result");
    await page.close();
  }
} finally {
  await browser.close();
}
