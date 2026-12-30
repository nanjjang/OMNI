// A search result has to move the actual selection, even past a table
// page or horizontal scroll. Never apply stale results or rewrite a draft.
import { chromium, webkit, firefox } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const engine = { webkit, firefox }[process.argv[3]] || chromium;
const url = process.argv[2] || pathToFileURL("dist/index.html").href;
const b = await engine.launch();
const failures = [];
const count = 28032;
const csv = [
  "Parcel,Owner,Item,Area,Station,City",
  ...Array.from({ length: count }, (_, i) =>
    [
      String(i + 1).padStart(7, "0"),
      "Morgan Lee",
      "Map of ferry routes",
      "Collection counter",
      "Desk " + (i % 4),
      i === count - 2 ? "서울" : i % 2 ? "Busan" : "Daejeon",
    ].join(","),
  ),
].join("\n");
try {
  const ctx = await b.newContext({
    viewport: { width: 358, height: 740 },
    locale: "en-US",
    offline: url.startsWith("file:"),
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12500);
  p.on("pageerror", (e) => failures.push(e.message));
  await p.goto(url);
  await p.click("#rawView");
  await p.fill("#raw", csv);
  await p.waitForFunction(() =>
    document.getElementById("index").textContent.includes("28032"),
  );
  await p.fill("#rule", "{{Parcel}} / {{City}}");
  const open = async () => {
    await p.keyboard.press("Control+k");
    await p.waitForSelector("#query");
  };
  const query = async (text) => {
    await p.fill("#query", text);
    await p.waitForSelector("#matches [aria-selected=true]");
  };
  await open();
  await query("@서울 morgan");
  assert.equal(await p.locator("[data-kind=record] .cmdMain").count(), 1);
  if (engine === chromium) {
    const a = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      a.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
  }
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue("#example"), "0028031 / 서울");
  const match = p.locator("#sheet [data-found]");
  assert.equal(await match.innerText(), "서울");
  const rect = await match.boundingBox();
  assert.ok(
    rect.x >= 0 &&
      rect.x + rect.width <= 358 &&
      rect.y >= 0 &&
      rect.y + rect.height <= 740,
    "The matching column must be on screen",
  );
  await open();
  // Queue two input events without waiting for the first large search.
  await p.locator("#query").evaluate((input) => {
    for (const text of ["@morgan", "#104"]) {
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await p.waitForSelector("#matches [aria-selected=true]");
  assert.equal(await p.innerText(".cmdOption .cmdMain"), "0000104");
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue("#example"), "0000104 / Busan");
  await open();
  await query("@Morgan");
  await p.locator("[data-kind=page]").last().click();
  await p.press("#query", "ArrowDown");
  await p.press("#query", "Enter");
  assert.equal(await p.inputValue("#example"), "0000034 / Busan");
  await open();
  await query("답장 offline");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#rvPageBody");
  await p.click("#rvBack");
  await p.click('[data-close="intake"]');
  assert.equal(await p.inputValue("#raw"), csv);
  assert.equal(await p.inputValue("#example"), "0000034 / Busan");
  // A sender rehearsal and a received request are different tasks. Both
  // should leave this filtered table intact, including its active row.
  await open();
  await query("qr 답장");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#xShow[open]");
  await p.click("#xClose");
  await p.click("#rmEdit");
  await p.click("#rvBack");
  await p.click('[data-close="intake"]');
  await open();
  await query("qr 읽기");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#riScan");
  await p.click("#riClose");
  assert.equal(await p.inputValue("#raw"), csv);
  assert.equal(await p.inputValue("#example"), "0000034 / Busan");
  assert.deepEqual(failures, []);
  console.log(
    engine.name(),
    "A normalized two-field search revealed the last column near row 28,000. A newer jump superseded the search, keyboard paging selected the right output and a bilingual example preserved the draft.",
  );
} finally {
  await b.close();
}
