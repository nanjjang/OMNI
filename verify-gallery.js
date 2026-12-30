// A saved tool must survive a reload and keep its rule without caching the
// source. Rejecting an example must protect the open draft. Use an isolated
// HTTP origin to exercise actual localStorage, including removal and reuse.
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { parseLink } from "./share.js";
import assert from "node:assert/strict";
const html = readFileSync("dist/index.html");
mkdirSync("work", { recursive: true });
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(html);
});
const browser = await chromium.launch();
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const app = "http://127.0.0.1:" + server.address().port + "/";
  const ctx = await browser.newContext({
    locale: "en",
    viewport: { width: 1320, height: 840 },
  });
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage();
  await p.goto(app + "#gallery");
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "work/gallery.png" });
  await p.fill("#browseFilter", "duplicate");
  await p.press("#browseFilter", "Enter");
  await p.waitForSelector("#audit[open]");
  assert.match(await p.innerText("#auditIssues"), /M-042|Duplicate/i);
  await p.click("#auditClose");
  p.once("dialog", (d) => d.accept());
  await p.click("#blank");
  const raw =
    "Name,Team,Code,Notes\nClara Rao,Research,R-016,KEEP-PRIVATE-2254\nAlma Kim,Ops,O-841,Other";
  await p.fill("#raw", raw);
  // A mixed-language topic search should open the comparison itself and
  // must not replace a private, unsaved source with the example notes.
  await p.click("#recipes");
  await p.click('[data-topic="tables"]');
  await p.fill("#browseFilter", "엑셀 conflict");
  await p.press("#browseFilter", "Enter");
  await p.waitForSelector(".rvConflict");
  await p.click("#rvBulk");
  await p.click("#rvApply");
  await p.waitForSelector("#intakeUndo:enabled");
  assert.match(await p.inputValue("#intakeRaw"), /Room: Lab 2/);
  await p.click('[data-close="intake"]');
  assert.equal(await p.inputValue("#raw"), raw);
  // A pasted URL in the current tab should preview before replacing a draft.
  await p.goto(app + "#project");
  await p.waitForSelector("#workResume:visible");
  await p.click("#workCancel");
  assert.equal(await p.inputValue("#raw"), raw);
  // Starting a project from the gallery is a preview, too. Opening at a
  // selected record must be reversible without caching the previous draft.
  await p.click("#recipes");
  await p.fill("#browseFilter", "프로젝트 replay");
  await p.press("#browseFilter", "Enter");
  await p.waitForSelector("#workRow");
  await p.fill("#workRow", "11");
  await p.press("#workRow", "Enter");
  assert.match(await p.innerText(".recordFields"), /HELSINKI/);
  assert.equal(await p.inputValue("#raw"), raw);
  await p.click("#workResume");
  assert.match(await p.textContent("#index"), /11/);
  assert.match(await p.inputValue("#example"), /HELSINKI/);
  await p.click("#workSwitch");
  assert.equal(await p.inputValue("#raw"), raw);
  await p.click("#recipes");
  p.once("dialog", (d) => d.dismiss());
  await p.click('[data-starter="badges"]');
  assert.equal(await p.inputValue("#raw"), raw);
  await p.click('[data-view="recipes"]');
  await p.locator("#cards button").filter({ hasText: "Event badges" }).click();
  assert.match(await p.innerText("#out"), /O-841 \/ Alma Kim · OPS/);
  await p.click("#pack");
  await p.fill("#toolTitle", "Event desk");
  p.once("dialog", (d) => d.dismiss());
  await p.click("#keepTool");
  assert.deepEqual(await p.evaluate(() => Object.keys(localStorage)), []);
  p.once("dialog", (d) => d.accept());
  await p.click("#keepTool");
  await p.click("#keepTool");
  const entries = await p.evaluate(() => Object.values(localStorage));
  assert.equal(entries.length, 1);
  const saved = parseLink(entries[0]);
  assert.ok(!/Clara Rao|R-016|KEEP-PRIVATE-2254/.test(JSON.stringify(saved)));
  await p.evaluate(() => localStorage.setItem("unrelated", "Keep me"));
  await p.reload();
  await p.setViewportSize({ width: 320, height: 740 });
  await p.click('[data-view="saved"]');
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  assert.ok(
    await p
      .locator("#library")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  const newPage = ctx.waitForEvent("page");
  await p.click("#shelf a[target]");
  const runner = await newPage;
  await runner.waitForSelector("#toolName:visible");
  assert.equal(await runner.inputValue("#raw"), "");
  await runner.fill("#raw", "Team,Code,Name\nCrew,E-0004,Harper Lane");
  assert.equal(await runner.innerText("#out"), "E-0004 / Harper Lane · CREW");
  await runner.close();
  p.once("dialog", (d) => d.accept());
  await p.click("#shelf button");
  assert.deepEqual(await p.evaluate(() => Object.entries(localStorage)), [
    ["unrelated", "Keep me"],
  ]);
  await p.click('[data-view="explore"]');
  await p.click('[data-starter="messages"]');
  await p.click("#useRows");
  assert.match(await p.innerText("#out"), /002\s+Cloud Chair\s+8/);
  assert.deepEqual(errors, []);
  console.log(
    "Gallery preserved an open draft. Declining did not store anything. Only the reviewed rules survived reload. Reuse, deletion and other site data were checked.",
  );
} finally {
  server.close();
  await browser.close();
}
