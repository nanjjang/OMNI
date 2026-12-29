// The same value can appear several times. Only the chosen occurrence may
// change. A failed full-table scan must invalidate any previous Apply state.
import { chromium, webkit, firefox } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const browser = await engine.launch();
mkdirSync("work", { recursive: true });
const errors = [];
async function screen(locale, width, height, theme) {
  const ctx = await browser.newContext({
    locale,
    viewport: { width, height },
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  ctx.setDefaultTimeout(9000);
  ctx.on("page", (p) =>
    p.on("pageerror", (error) => errors.push(error.message)),
  );
  return ctx.newPage();
}
async function audit(p) {
  if (engine !== chromium) return;
  const result = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
}
// A disconnected wire or a wrong field after resizing would lead the user
// to edit the wrong record. Match the rendered positions, not just IDs.
async function traceLinks(page, expected) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
    );
  });
  const links = await page.evaluate(() => {
    const center = (r) => r.left + r.width / 2;
    const anchors = [...document.querySelectorAll("#liveInputs button")];
    const results = [...document.querySelectorAll("#liveValue [data-field]")];
    function meet(list, x, y, edge) {
      const node = list.find((el) => {
        const box = el.getBoundingClientRect();
        return Math.abs(center(box) - x) < 1.5 && Math.abs(box[edge] - y) < 1.5;
      });
      return node ? node.querySelector("bdi").textContent : "DISCONNECTED";
    }
    return [...document.querySelectorAll("#liveWires path.thread")].map(
      (path) => {
        const matrix = path.getScreenCTM();
        const a = path.getPointAtLength(0).matrixTransform(matrix);
        const b = path
          .getPointAtLength(path.getTotalLength())
          .matrixTransform(matrix);
        return [
          meet(anchors, a.x, a.y, "bottom"),
          meet(results, b.x, b.y, "top"),
        ];
      },
    );
  });
  assert.deepEqual(links, expected);
}
try {
  const home = await screen("en-US", 1350, 930, "light");
  await home.goto(base);
  await traceLinks(home, [
    ["D-042", "D-042"],
    ["Maya Chen", "Maya Chen"],
    ["Design", "DESIGN"],
  ]);
  // The projection reorders fields and repeats Code. Editing the Team
  // from the diagram must keep both uses of the code and the other rows.
  await home.fill("#rule", "{{Code}} / {{Team|upper}} / {{Code}}");
  await home.click("#liveNext");
  await home.setViewportSize({ width: 810, height: 940 });
  await traceLinks(home, [
    ["R-018", "R-018"],
    ["Research", "RESEARCH"],
    ["R-018", "R-018"],
  ]);
  await home
    .locator("#liveInputs button")
    .filter({ hasText: "Research" })
    .press("Enter");
  assert.equal(
    await home.evaluate(() => document.activeElement.value),
    "Research",
  );
  await home.keyboard.insertText("Film, 서울");
  await home.click("#recordSave");
  await traceLinks(home, [
    ["R-018", "R-018"],
    ["Film, 서울", "FILM, 서울"],
    ["R-018", "R-018"],
  ]);
  assert.deepEqual((await home.innerText("#out")).split("\n").slice(0, 2), [
    "D-042 / DESIGN / D-042",
    "R-018 / FILM, 서울 / R-018",
  ]);
  await home.fill(
    "#rule",
    "{{Team}} · " + "long fixed description ".repeat(3) + " · {{Name}}",
  );
  await home.setViewportSize({ width: 320, height: 792 });
  await traceLinks(home, []);
  assert.equal(
    await home
      .locator("#liveValue [data-field]")
      .last()
      .evaluate((el) => getComputedStyle(el, "::before").content),
    '"Name"',
  );
  await home.context().close();
  const p = await screen("en-US", 1440, 965, "light");
  await p.goto(base + "#trace");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForSelector("#traceRows button");
  assert.equal(await p.innerText("#traceOrigin mark"), "03064");
  assert.deepEqual(
    await p.locator('#traceRows [data-index="3"] mark').allTextContents(),
    ["03064", "03064"],
  );
  await audit(p);
  if (engine === chromium) await p.screenshot({ path: "work/visual.png" });
  await p.selectOption(".traceOperationHead select", "digits");
  await p.waitForSelector("#traceApply:enabled");
  assert.deepEqual(await p.locator("#traceOrigin mark").allTextContents(), [
    "2",
    "03064",
  ]);
  assert.equal(await p.innerText("#traceRows .newValue mark"), "2");
  await p.click("#traceFilter");
  assert.deepEqual(await p.locator("#traceRows .newValue").allTextContents(), [
    "#203064 · LIMA",
  ]);
  await p.click("#traceApply");
  assert.equal((await p.innerText("#out")).split("\n")[3], "#203064 · LIMA");
  await p.click("#undo");
  assert.equal((await p.innerText("#out")).split("\n")[3], "#03064 · LIMA");

  // A move changes the order, without losing the literal parts or the field's operations.
  await p.click("#liveEdit");
  const city = p.locator('#traceParts [data-part="3"]');
  const firstPart = p.locator('#traceParts [data-part="0"]');
  if (engine === chromium) await city.dragTo(firstPart);
  else await city.press("Alt+Home");
  await p.click("#traceApply:enabled");
  assert.equal((await p.innerText("#out")).split("\n")[3], "LIMA#03064 · ");
  await p.click("#liveEdit");
  await firstPart.press("Alt+End");
  await p.click("#traceApply:enabled");
  assert.equal((await p.innerText("#out")).split("\n")[3], "#03064 · LIMA");
  await p.click("#liveEdit");
  await p.click("#traceNext");
  await p.click("#traceNext");
  await p.locator('#traceRows [data-index="5"][aria-pressed="true"]').waitFor();
  await p.keyboard.press("Escape");
  await p.click("#reset");
  await p.click("#rawView");
  await p.fill(
    "#raw",
    "From,To,Note\nSeoul,Seoul,SECRET-27626\nOslo,Lima,SECRET-81818",
  );
  await p.fill("#rule", "{{From}} > {{From}}");
  // The second occurrence is reached through a real output row.
  await p.locator('#out [data-record="1"][data-segment="2"]').click();
  assert.equal(await p.innerText("#traceCount"), "2 / 2");
  await p.selectOption("#traceSource", "To");
  await p.waitForSelector("#traceApply:enabled");
  assert.deepEqual(
    await p.locator(".impactLine.different .newValue").allTextContents(),
    ["Oslo > Lima"],
  );
  await p.locator('#traceParts [data-part="1"]').click();
  await p.fill("#traceLiteral", "{{Note}}");
  await p.locator("#traceProblem").filter({ hasText: "braces" }).waitFor();
  assert.ok(await p.isDisabled("#traceApply"));
  await p.fill("#traceLiteral", " → ");
  await p.locator('#traceParts [data-part="2"]').click();
  await p.click("#stepAdd");
  await p.selectOption(".traceOperationHead select", "upper");
  await p.click("#traceApply:enabled");
  const expected = "Seoul → SEOUL\nOslo → LIMA";
  assert.equal(await p.innerText("#out"), expected);
  await p.click("#undo");
  assert.equal(await p.innerText("#out"), "Seoul > Seoul\nOslo > Oslo");
  await p.click("#redo");
  assert.equal(await p.innerText("#out"), expected);

  // The visual trace is not part of the shared artifact.
  await p.click("#pack");
  const download = p.waitForEvent("download");
  await p.click("#confirm");
  const path = "work/visual-" + engine.name() + ".html";
  await (await download).saveAs(path);
  assert.doesNotMatch(readFileSync(path, "utf8"), /SECRET-27626|SECRET-81818/);
  const fresh = await p.context().newPage();
  await fresh.goto(pathToFileURL(path).href);
  assert.ok(await fresh.isHidden("#livePane"));
  await fresh.fill("#raw", "To,From\nSão Paulo,Berlin");
  assert.equal(await fresh.innerText("#out"), "Berlin → SÃO PAULO");
  await fresh.close();

  // False success on the first 150 records would put the wrong operation into a saved rule.
  if (!(await p.isVisible("#raw"))) await p.click("#rawView");
  await p.fill(
    "#raw",
    "SKU,City\n" + "A-042-NAVY,Oslo\n".repeat(2102) + "orphan,Lima",
  );
  await p.fill("#rule", "{{SKU}}");
  await p.click("#liveEdit");
  await p.click("#stepAdd");
  await p.selectOption(".traceOperationHead select", "part");
  await p
    .locator("#traceProblem")
    .filter({ hasText: /2103|2,103/ })
    .waitFor();
  assert.ok(await p.isDisabled("#traceApply"));
  await p.click("#traceReveal");
  assert.equal(await p.innerText("#traceOrigin"), "orphan");
  await p.selectOption(".traceOperationHead select", "lower");
  await p.click("#traceApply:enabled");
  assert.match(await p.innerText("#out"), /orphan/);
  assert.equal(await p.inputValue("#rule"), "{{SKU|lower}}");

  const phone = await screen("ko-KR", 375, 812, "dark");
  await phone.goto(base);
  await phone.evaluate(() => document.fonts.ready);
  const first = await phone
    .locator("#liveValue")
    .evaluate((el) => [
      el.getBoundingClientRect().bottom <= innerHeight,
      el.scrollHeight <= el.clientHeight,
      el.scrollWidth <= el.clientWidth,
    ]);
  assert.deepEqual(first, [true, true, true]);
  await phone.click("#liveNext");
  assert.match(await phone.innerText("#liveValue"), /박지우/);
  if (engine === chromium)
    await phone.screenshot({ path: "work/visual-mobile.png" });
  await phone.locator('#liveValue [data-field="0"]').press("Enter");
  await phone.locator("#traceRows button").first().waitFor();
  await phone.click("#traceText");
  await phone.fill("#traceLiteral", " (VIP)");
  await phone.click("#traceLeft");
  await phone.click("#traceApply:enabled");
  assert.match(await phone.innerText("#out"), /\[0022\]  \(VIP\)박지우 님/);
  await phone.click("#liveEdit");
  await phone.click("#traceRemove");
  await phone.keyboard.press("Escape");
  assert.match(await phone.innerText("#out"), /VIP/);

  const mini = await screen("ko-KR", 320, 740, "dark");
  await mini.goto(base + "#trace");
  await mini.selectOption(".traceOperationHead select", "digits");
  await mini.click("#traceFilter");
  await audit(mini);
  assert.equal(
    await mini
      .locator("#visual")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "Verified just one edited occurrence, a single changed digit, late failures, non-leaking offline replay, narrow-screen reordering, cancel and undo.",
  );
} finally {
  await browser.close();
}
