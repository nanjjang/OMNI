// A card must work after a messaging app recompresses it. A recipient
// offline must be able to run the same recipe seen by an independent reader.
// Neither operation should open a foreign address or carry across input rows.
import { chromium, firefox, webkit } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { encode } from "uqr";
import { parseLink } from "./share.js";

const engine = { chromium, firefox, webkit }[process.argv[2] || "chromium"];
const base = pathToFileURL("dist/index.html").href;
const browser = await engine.launch();
mkdirSync("work", { recursive: true });
try {
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    locale: "en-US",
  });
  ctx.setDefaultTimeout(16000);
  const errors = [],
    requests = [];
  ctx.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url().slice(0, 60));
  });
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  await ctx.setOffline(true);
  const maker = await ctx.newPage();
  await maker.goto(base + "#badges");
  await maker.click("#layoutClose");
  await maker.click("#rawView");
  await maker.fill(
    "#raw",
    "Name,Team,City,Code\nPRIVATE-GUEST-724,Icons,Lille,O-53917",
  );
  await maker.click("#pack");
  await maker.check("#includeLayout");
  await maker.fill("#toolTitle", "Visitor badges");
  await maker.click("#showCard");
  await maker.waitForSelector("#cardWriter[open]");
  assert.ok(
    await maker
      .locator("#cardWriter")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  const save = maker.waitForEvent("download");
  await maker.click("#cardSave");
  const path = "work/Visitor-Badges.omni.png";
  await (await save).saveAs(path);
  await maker.locator("#toolCard").screenshot({ path: "work/phone-card.png" });
  const jpeg = await maker.locator("#toolCard").evaluate((canvas) => {
    const resized = document.createElement("canvas");
    resized.width = 600;
    resized.height = 770;
    resized.getContext("2d").drawImage(canvas, 0, 0, 600, 770);
    return resized.toDataURL("image/jpeg", 0.75).split(",")[1];
  });
  writeFileSync("work/saved-card.jpg", Buffer.from(jpeg, "base64"));
  const link = execFileSync("python", ["test/read-card.py"], {
    encoding: "utf8",
  }).trim();
  const shared = parseLink(new URL(link).hash);
  assert.ok(!JSON.stringify(shared).includes("PRIVATE-GUEST-724"));
  assert.equal(shared.layout.qr, "Pass");

  const p = await ctx.newPage();
  await p.goto(base);
  await p.click("#rawView");
  const draft = "Note,ID\nDo not overwrite,004";
  await p.fill("#raw", draft);
  const chooser = p.waitForEvent("filechooser");
  await p.click("#open");
  await (await chooser).setFiles(path);
  await p.waitForSelector("#cardDetails:visible");
  // Replace the card with an ordinary QR in the same reader. No old links,
  // no automatic navigation, no stale tool, then recover from the JPEG.
  const foreign = await p.evaluate(
    ({ size, data }) => {
      const c = document.createElement("canvas");
      c.width = c.height = size * 10;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "black";
      data.forEach((line, y) =>
        line.forEach((on, x) => {
          if (on) ctx.fillRect(x * 10, y * 10, 10, 10);
        }),
      );
      return c.toDataURL().split(",")[1];
    },
    encode("https://example.org/not-a-tool", { border: 4 }),
  );
  await p.setInputFiles("#cardFile", {
    name: "ordinary.png",
    mimeType: "image/png",
    buffer: Buffer.from(foreign, "base64"),
  });
  await p.getByText(/Nothing was opened/).waitFor();
  assert.ok(!(await p.isVisible("#cardRun")));
  await p.setInputFiles("#cardFile", "work/saved-card.jpg");
  await p.waitForSelector("#cardDetails:visible");
  assert.deepEqual(JSON.parse(await p.textContent("#cardData")), shared);
  const standalone = p.waitForEvent("download");
  await p.click("#cardHTML");
  const file = "work/from-card.html";
  await (await standalone).saveAs(file);
  assert.ok(
    !/PRIVATE-GUEST-724|Do not overwrite/.test(readFileSync(file, "utf8")),
  );
  const popup = ctx.waitForEvent("page");
  await p.click("#cardRun");
  const local = await popup;
  const replay = await ctx.newPage();
  await replay.goto(pathToFileURL(file).href);
  const linked = await ctx.newPage();
  await linked.goto(base + new URL(link).hash);
  for (const tab of [local, replay, linked]) {
    await tab.bringToFront();
    await tab.waitForSelector("#toolName:visible");
    assert.equal(await tab.inputValue("#raw"), "");
    await tab.click("#raw");
    await tab.fill("#raw", "Code,Team,Name,City\nA-007,Studio,김나리,서울");
    assert.equal(await tab.innerText("#out"), "김나리\tSTUDIO · 서울\tA-007");
    await tab.click("#printCards");
    assert.equal(await tab.inputValue("#cardQr"), "Pass");
    assert.match(await tab.innerText("#proofCard"), /A-007/);
    await tab.click("#layoutClose");
    await tab.close();
  }
  assert.equal(await p.inputValue("#raw"), draft);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "decoded the mobile preview, full card and recompressed JPEG identically. A foreign QR was ignored. Replayed the tool and layout offline without touching an open draft.",
  );
} finally {
  await browser.close();
}
