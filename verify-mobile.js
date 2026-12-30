// A fixed dock must never cover the target of a jump. Check touch
// navigation against actual row switches and edits, including the case
// that invalid input must retire the previous result immediately.
import assert from "node:assert/strict";
import { chromium, webkit, firefox } from "playwright";
import { pathToFileURL } from "node:url";
const engine = { webkit, firefox }[process.argv[3]] || chromium;
const b = await engine.launch();
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const errors = [];
try {
  for (const width of [320, 375, 768]) {
    const ko = width === 375;
    const ctx = await b.newContext({
      viewport: {
        width,
        height: width === 768 ? 1024 : width === 375 ? 812 : 704,
      },
      locale: ko ? "ko-KR" : "en-US",
      hasTouch: true,
      isMobile: engine !== firefox,
      offline: base.startsWith("file:"),
      colorScheme: width === 320 ? "dark" : "light",
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(7200);
    await p.goto(base);
    await p.evaluate(() => document.fonts.ready);
    const tap = async (step, id) => {
      await p.tap("#go-" + step);
      await p.waitForSelector("#go-" + step + '[aria-current="location"]');
      const hit = await p.locator(id).evaluate((el) => {
        const rect = el.getBoundingClientRect(),
          nav = document.querySelector("#studioNav").getBoundingClientRect();
        return (
          rect.y >= 0 &&
          rect.bottom <= nav.y &&
          el.contains(
            document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
            ),
          )
        );
      });
      assert.ok(hit, width + " " + id + " is covered or out of view");
    };
    await tap("result", "#copy");
    await tap("editor", "#rule");
    const rule = ko ? "{{번호}} · {{도시}}" : "{{Code}} · {{City}}";
    await p.fill("#rule", rule);
    await p.waitForSelector("#peekValue");
    assert.equal(
      await p.textContent("#peekValue"),
      ko ? "0021 · 서울" : "D-042 · Taipei",
    );
    const visible = await p
      .locator("#peekValue")
      .evaluate(
        (n) => n.scrollWidth <= n.clientWidth + 1 && n.clientWidth > 135,
      );
    assert.ok(visible, "A short output must fit in the dock on " + width);
    assert.ok(await p.isVisible("#peekNext .icon"));
    await p.tap("#peekNext");
    const next = ko ? "0022 · 대전" : "R-018 · Seoul";
    assert.equal(await p.textContent("#peekValue"), next);
    assert.equal(await p.inputValue("#example"), next);
    await p.tap("#peekResult");
    await p.waitForSelector("#visual[open]");
    assert.equal(await p.textContent("#traceFull"), next);
    await p.keyboard.press("Escape");
    await p.fill("#rule", "{{Missing field}}");
    await p.waitForSelector("#rowPeek", { state: "hidden" });
    assert.equal(await p.textContent("#peekValue"), "");
    await p.fill("#rule", rule);
    await tap("source", "#editRow");
    await p.tap("#editRow");
    const city = p.locator("#recordFields textarea").nth(ko ? 1 : 2);
    await city.fill("오사카");
    await p.tap("#recordSave");
    await p.waitForSelector("#record", { state: "hidden" });
    assert.equal(
      await p.textContent("#peekValue"),
      ko ? "0022 · 오사카" : "R-018 · 오사카",
    );
    await tap("result", "#copy");
    assert.ok((await p.innerText("#out")).includes("오사카"));
    await tap("preview", "#liveEdit");
    assert.ok((await p.innerText("#liveValue")).includes("오사카"));
    await ctx.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "Touch jumps reached unobstructed controls. The dock, visual editor and output agreed after changing rows, invalidating a rule and editing a city.",
  );
} finally {
  await b.close();
}
