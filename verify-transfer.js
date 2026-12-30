// Prove the two independent, offline editors exchange exactly the approved
// change, even with an incorrect or damaged code in the middle. The only
// connection between these contexts is the QR image the user would share.
import { chromium, webkit, firefox } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { simulatedCamera } from "./camera-fixture.js";
import { readCode } from "./qr-reader.js";
import assert from "node:assert/strict";

const engine = { webkit, firefox }[process.argv[3]] || chromium;
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const dir = "work/transfer-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
const browser = await engine.launch();
const errors = [];
async function open(hash, phone = false) {
  const p = await browser.newPage({
    viewport: phone
      ? { width: 320, height: 700 }
      : { width: 1340, height: 850 },
    locale: phone ? "ko-KR" : "en-US",
    offline: base.startsWith("file:"),
    colorScheme: phone ? "dark" : "light",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8900);
  p.on("pageerror", (e) => errors.push(e.message));
  if (base.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url().slice(0, 78));
    });
  await simulatedCamera(p, true);
  await p.goto(base + hash);
  return p;
}
async function save(p, button) {
  const [d] = await Promise.all([p.waitForEvent("download"), button.click()]);
  const dest = dir + d.suggestedFilename();
  await d.saveAs(dest);
  return dest;
}
try {
  const author = await open("#reply");
  await author.waitForSelector("#rvPageBody");
  const before = await author.inputValue("#intakeRaw");
  await author.click("#rvPreview");
  await author
    .frameLocator("#rmFrame")
    .locator("#field-3")
    .fill("preview only");
  await author.click("#rmCode");
  await author.waitForSelector("#xReveal");
  assert.equal(await author.isVisible("#xSquare"), false);
  const link = await author.locator("#xJoin").evaluate((c) => {
    const { width, height } = c;
    return {
      width,
      height,
      data: Array.from(
        c.getContext("2d").getImageData(0, 0, width, height).data,
      ),
    };
  });
  assert.equal(
    readCode({ ...link, data: Uint8ClampedArray.from(link.data) }),
    "https://nanjjang.github.io/OMNI/#inbox",
  );
  await author.click("#xReveal");
  assert.equal(await author.isVisible("#xJoin"), false);
  const request = await save(author, author.locator("#xSave"));
  await author.click("#xHide");
  assert.equal(await author.isVisible("#xSquare"), false);
  await author.click("#xReveal");
  const phone = await open("#inbox", true);
  await phone.click("#riScan");
  await phone.setInputFiles("#xrFile", request);
  const guest = phone.frameLocator("#requestInbox iframe");
  await guest.locator("#next").click();
  assert.match(await guest.locator("#identifiers").textContent(), /0058/);
  assert.equal(await guest.locator("#field-3").inputValue(), "East studio");
  await guest.locator("#field-3").fill("Lab 2 · 동쪽");
  await guest.locator("#review").click();
  await guest.locator("#returnQR").click();
  await guest.locator("#xReveal").click();
  assert.equal(await guest.locator("#xPractice").isVisible(), false);
  const reply = await save(phone, guest.locator("#xSave"));
  await author.click("#xReturn");
  await author.waitForSelector("#xRead[open]");
  assert.equal(await author.isVisible("#rvOldSlot.loaded"), true);
  await author.setInputFiles("#xrFile", request);
  await author
    .locator("#xrError")
    .filter({ hasText: /request/i })
    .waitFor();
  await author.setInputFiles("#xrFile", {
    name: "cut.png",
    mimeType: "image/png",
    buffer: readFileSync(reply).subarray(0, 75),
  });
  await author.locator("#xrError").filter({ hasText: /image/i }).waitFor();
  assert.equal(await author.isVisible("#rvNewSlot.loaded"), false);
  await author.setInputFiles("#xrFile", reply);
  await author.click("#rvStart:enabled");
  assert.equal(await author.inputValue("#intakeRaw"), before);
  await author.click("#rvBulk:enabled");
  await author.click("#rvApply");
  assert.equal(
    await author.inputValue("#intakeRaw"),
    before.replace(
      "Room: East studio\nCode: 0058",
      "Room: Lab 2 · 동쪽\nCode: 0058",
    ),
  );
  if (engine === chromium) await live(request);
  await sequence(request);
  await lesson();
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "The real request and reply PNGs survived offline exchange. A wrong or damaged code did not change the source. Only the reviewed room for 0058 changed.",
  );
} finally {
  await browser.close();
}

async function live(request) {
  const live = await open("#inbox", true);
  await live.click("#riScan");
  assert.deepEqual(await live.evaluate(() => testCamera.calls), []);
  // Permission is denied, then a canceled request completes late.
  await live.click("#xrStart");
  await live.waitForSelector("#xrError:visible");
  await live.evaluate(
    (uri) => {
      testCamera.pass = uri;
      testCamera.mode = "wait";
    },
    "data:image/png;base64," + readFileSync(request).toString("base64"),
  );
  await live.click("#xrStart");
  await live.waitForFunction(() => !!testCamera.resume);
  await live.click("#xrClose");
  await live.evaluate(() => testCamera.resume());
  await live.waitForFunction(
    () => testCamera.streams.length === 1 && !testCamera.streams[0].active,
  );
  assert.equal(await live.isVisible("#requestInbox iframe"), false);
  // The full scanner decodes rotated output through the video element.
  await live.evaluate(() => {
    testCamera.mode = "allow";
  });
  await live.click("#riScan");
  await live.click("#xrStart");
  const guest = live.frameLocator("#requestInbox iframe");
  await guest.locator("#next").click();
  assert.match(await guest.locator("#identifiers").textContent(), /0058/);
  await live.waitForFunction(
    () =>
      testCamera.streams.length === 2 &&
      testCamera.streams.every((s) => !s.active),
  );
  assert.equal(
    await live.evaluate(() => testCamera.calls.some((c) => c.audio !== false)),
    false,
  );
  await live.close();
}

async function sequence(other) {
  const desk = await open("");
  await desk.click("#rawView");
  const rows = Array.from({ length: 117 }, (_, i) => [
    String(100 + i).padStart(5, "0"),
    "방 " + (i + 1) + " · North",
  ]);
  const text =
    "ID,Room,Private\n" +
    rows.map((row) => row.join(",") + ",do not share").join("\n");
  await desk.fill("#raw", text);
  await desk.click("#reviewTable");
  await desk.selectOption('.rmRole select[aria-label="Room"]', "edit");
  await desk.click("#rvPreview");
  await desk.click("#rmCode");
  await desk.click("#xReveal");
  await desk.waitForSelector("#xPlay");
  const parts = await desk.locator("#xDots i").count();
  assert.ok(parts >= 3, "must exercise a missing middle frame");
  const screens = [];
  for (let i = 0; i < parts; i++) {
    if (i === 0) {
      screens.push(await save(desk, desk.locator("#xSave")));
    } else {
      const name = dir + "screen" + i + ".png";
      if (i === parts - 1) await desk.screenshot({ path: name });
      else await desk.locator("#xSquare").screenshot({ path: name });
      screens.push(name);
    }
    await desk.click("#xNext");
  }
  await desk.click("#xPlay");
  await desk.waitForFunction(() =>
    document.querySelector("#xDots i:nth-child(2).on"),
  );
  await desk.click("#xHide");
  assert.equal(await desk.isVisible("#xSquare"), false);
  const target = await open("#inbox");
  await target.click("#riScan");
  const end = screens.at(-1);
  // A pasted full-window screenshot, a duplicate and a different request.
  // Keep the system clipboard untouched.
  if (engine === chromium) {
    await target.locator("#xrStart").evaluate((button, url) => {
      const bytes = Uint8Array.from(atob(url), (c) => c.charCodeAt(0));
      const data = new DataTransfer();
      data.items.add(new File([bytes], "screen.png", { type: "image/png" }));
      button.dispatchEvent(
        new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: data,
        }),
      );
    }, readFileSync(end).toString("base64"));
    await target.locator("#xrCount").filter({ hasText: "1 of " }).waitFor();
  }
  await target.setInputFiles("#xrFile", [end, end, other]);
  await target
    .locator("#xrError")
    .filter({ hasText: /different set/ })
    .waitFor();
  assert.equal(
    await target.innerText("#xrCount"),
    "1 of " + parts + " codes read",
  );
  assert.equal(await target.isVisible("#requestInbox iframe"), false);
  await target.setInputFiles("#xrFile", screens.slice(0, -1).reverse());
  const frame = target.frameLocator("#requestInbox iframe");
  await frame.locator("#field-1").waitFor();
  assert.deepEqual(
    JSON.parse(await frame.locator("#omni-review-data").textContent()).rows,
    rows,
  );
  await target.close();
  await desk.close();
  // A very long field cannot fit even after compression. Keep its exact
  // text and drop the excluded column when falling back to a file.
  const big = await open("");
  const value = "지점 기록 · ".repeat(3500);
  await big.click("#rawView");
  await big.fill("#raw", "ID,Room,Private\n007," + value + "end,omit");
  await big.click("#reviewTable");
  await big.selectOption('.rmRole select[aria-label="Room"]', "edit");
  await big.click("#rvPreview");
  await big.click("#rmCode");
  const file = await save(big, big.locator("#xBackup"));
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")).rows, [
    ["007", value + "end"],
  ]);
  console.log(
    engine.name(),
    parts,
    "displayed codes restored the selected records in reverse order. The oversized request retained its values in JSON.",
  );
  await big.close();
}

// In the one-screen lesson only the demo frame gets a private return path.
// Starting or discarding it must leave the user's actual table untouched.
async function lesson() {
  const p = await open("#relay", true);
  const table = await p.inputValue("#raw");
  await p.waitForSelector("#xReveal");
  const notes = await p.inputValue("#intakeRaw");
  await p.click("#xReveal");
  await p.click("#xPractice");
  const f = p.frameLocator("#requestInbox iframe");
  await f.locator("#identifiers").filter({ hasText: "0042" }).waitFor();
  await f.locator("#next").click();
  await f.locator("#identifiers").filter({ hasText: "0058" }).waitFor();
  assert.equal(await f.locator("#field-3").inputValue(), "동쪽 작업실");
  await f.locator("#field-3").fill("관측소 2층");
  await f.locator("#review").click();
  await f.locator("#returnQR").click();
  await f.locator("#xReveal").click();
  await f.locator("#xPractice").click();
  await p.waitForSelector("#rvResult");
  assert.equal(await p.isDisabled("#rvApply"), true);
  assert.match(await p.textContent("#rvList"), /0058/);
  assert.equal(await p.inputValue("#intakeRaw"), notes);
  await p.click("#rvBulk");
  await p.click("#rvApply");
  const result = await p.inputValue("#intakeRaw");
  assert.equal(
    result,
    notes.replace(
      "장소: 동쪽 작업실\n번호: 0058",
      "장소: 관측소 2층\n번호: 0058",
    ),
  );
  assert.equal(await p.inputValue("#raw"), table);
  assert.deepEqual(await p.evaluate(() => testCamera.calls), []);
  await p.close();
}
