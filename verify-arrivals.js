// Exercise identical passes through manual entry, an exported phone PNG,
// the sample renderer and a synthetic video stream. No physical camera is
// requested. Each independent desk writes an Excel file for the other.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { pathToFileURL } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const engine = { firefox, webkit }[process.argv[3]] || chromium;
const dir = "work/roll-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
const b = await engine.launch();
const errors = [],
  contacts = [];
async function open(path, width, locale = "en-US") {
  const ctx = await b.newContext({
    locale,
    colorScheme: width === 320 ? "dark" : "light",
    viewport: { width, height: width === 320 ? 740 : 946 },
    reducedMotion: "reduce",
    offline: path.startsWith("file:"),
  });
  ctx.setDefaultTimeout(10500);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  if (path.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) contacts.push(r.url().slice(0, 60));
    });
  // Install the fixture on the isolated test page before application boot.
  // A rotated real pass is projected into a landscape canvas camera.
  await p.addInitScript(() => {
    window.testCamera = { calls: [], streams: [], mode: "reject" };
    const state = window.testCamera;
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        async getUserMedia(params) {
          state.calls.push(params);
          if (state.mode === "reject")
            throw new DOMException("fixture", "NotAllowedError");
          if (state.mode === "wait")
            await new Promise((resolve) => (state.resume = resolve));
          const image = new Image();
          image.src = state.pass;
          await image.decode();
          const film = document.createElement("canvas");
          film.width = 960;
          film.height = 540;
          const g = film.getContext("2d");
          const stream = film.captureStream(18);
          state.streams.push(stream);
          function paint() {
            if (!stream.active) return;
            g.fillStyle = "#676a75";
            g.fillRect(0, 0, 960, 540);
            g.save();
            g.translate(480, 270);
            g.rotate(0.073);
            g.drawImage(image, -155, -224, 310, 448);
            g.restore();
            requestAnimationFrame(paint);
          }
          paint();
          return stream;
        },
      },
    });
  });
  await p.goto(path);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
async function audit(p) {
  assert.ok(
    await p.evaluate(() =>
      [
        document.documentElement,
        document.querySelector("dialog[open]:last-of-type") ||
          document.querySelector("dialog[open]"),
      ].every((node) => !node || node.scrollWidth <= node.clientWidth + 1),
    ),
  );
  if (engine !== chromium) return;
  const out = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    out.violations.map((v) => [v.id, v.nodes.slice(0, 4).map((n) => n.target)]),
    [],
  );
}
async function save(p, id, file) {
  const event = p.waitForEvent("download");
  await p.click("#" + id);
  const path = dir + file;
  await (await event).saveAs(path);
  return path;
}
async function typed(p, key) {
  await p.fill("#gateCode", key);
  await p.press("#gateCode", "Enter");
}
async function upload(p, selector, file) {
  const promised = p.waitForEvent("filechooser");
  await p.click(selector);
  await (await promised).setFiles(file);
}
const n = (p) => p.textContent("#arrivedCount");
const feedback = (p) => p.innerText("#gateFeedback");
const waitResult = (p, type) =>
  p.waitForSelector("#gateFeedback[data-type=" + type + "]");
try {
  const desk = await open(base + "#arrivals", 1360);
  await desk.waitForSelector("#testArrival");
  assert.deepEqual(await desk.evaluate(() => testCamera.calls), []);
  await typed(desk, "A-0003");
  await waitResult(desk, "unknown");
  assert.equal(await n(desk), "0");
  await desk.click("#testArrival");
  await waitResult(desk, "new");
  assert.match(await feedback(desk), /Maya Chen/);
  const at = await desk.getAttribute(".guestClock time", "datetime");
  await desk.click("#testArrival");
  await waitResult(desk, "repeat");
  assert.equal(await n(desk), "1");
  assert.equal(await desk.getAttribute(".guestClock time", "datetime"), at);
  await typed(desk, "A-007");
  await desk.click("#rollHere");
  assert.deepEqual(await desk.locator(".guestCode").allTextContents(), [
    "A-003",
    "A-007",
  ]);
  await audit(desk);
  const first = await save(desk, "saveRoll", "shift-one.xlsx");
  await desk.click("#closeDoor");
  await desk.fill("#entrySearch", "A-003");
  await desk.click(".entryPass");
  const pass = await save(desk, "savePass", "visitor.png");
  await desk.click("[data-close=mobilePass]");
  const right = await open(base + "#arrivals", 320);
  await upload(right, "#gatePicture", pass);
  await waitResult(right, "new");
  assert.match(await feedback(right), /Maya Chen/);
  await right.click(".gateUndo");
  assert.equal(await n(right), "0");
  await right.click("#gateCamera");
  await right.waitForSelector("#doorIssue:visible");
  assert.match(await right.innerText("#doorIssue"), /permission/i);
  assert.equal(await n(right), "0");
  await typed(right, "A-003");
  await typed(right, "A-001");
  const second = await save(right, "saveRoll", "shift-two.xlsx");
  await upload(right, "#mergeRoll", first);
  await right.waitForSelector("#rollReview[open]");
  assert.deepEqual(
    (await right.locator("#rollChanges b").allTextContents()).slice(0, 2),
    ["1", "1"],
  );
  // The times under review must be the two original values and the exact
  // earlier one that will be written after approval. The header must fit.
  const secondTime = await right
    .locator(".guestRow.isHere")
    .filter({ hasText: "Maya Chen" })
    .locator("time")
    .getAttribute("datetime");
  const proposed = await right
    .locator(".visitPreview li")
    .filter({ hasText: "Maya Chen" })
    .locator("time")
    .evaluateAll((rows) => rows.map((t) => t.dateTime));
  assert.deepEqual(proposed, [secondTime, at, [secondTime, at].sort()[0]]);
  assert.ok(
    await right
      .locator(".reviewRollActions")
      .evaluate((x) =>
        Array.from(x.querySelectorAll("button")).every(
          (n) => n.scrollWidth <= n.clientWidth + 1,
        ),
      ),
  );
  await audit(right);
  await right.keyboard.press("Escape");
  assert.equal(
    await right
      .locator(".guestRow.isHere")
      .filter({ hasText: "Maya Chen" })
      .locator("time")
      .getAttribute("datetime"),
    secondTime,
  );
  assert.equal(await n(right), "2");
  await upload(right, "#mergeRoll", first);
  await right.click("#acceptRoll");
  assert.equal(await n(right), "3");
  await right.fill("#guestSearch", "ARI SILVA");
  assert.deepEqual(await right.locator(".guestCode").allTextContents(), [
    "A-001",
  ]);
  await audit(right);
  const merged = await save(right, "saveRoll", "both.xlsx");
  await upload(right, "#mergeRoll", first);
  await right.waitForSelector("#rollReview[open]");
  assert.ok(await right.isDisabled("#acceptRoll"));
  await right.keyboard.press("Escape");
  // The public example link must retain its earliest value and open the
  // filtered list even on a narrow display, without starting a camera.
  const instant = await open(base + "#twodesks", 390, "ko-KR");
  await instant.waitForSelector("#rollReview[open]");
  await instant.click("#acceptRoll");
  const visitors = instant.locator(".guestRow");
  assert.deepEqual(await visitors.locator(".guestCode").allTextContents(), [
    "A-001",
    "A-003",
    "A-007",
  ]);
  assert.match(
    await visitors.filter({ hasText: "김하늘" }).innerText(),
    /09:15:00/,
  );
  assert.deepEqual(await instant.evaluate(() => testCamera.calls), []);
  await instant.context().close();
  // A Korean roster with the same numbers but different names must not be blended.
  const other = await open(base + "#arrivals", 390, "ko-KR");
  await other.click("#testArrival");
  await upload(other, "#mergeRoll", merged);
  await other.waitForSelector("#doorIssue:visible");
  assert.match(await other.innerText("#doorIssue"), /명단이 달라/);
  assert.equal(await n(other), "1");
  await other.click("#closeDoor");
  await other.click("#shareForm");
  const app = await save(other, "confirm", "offline.html");
  const local = await open(pathToFileURL(app).href, 390);
  assert.equal(await local.inputValue("#raw"), "");
  await upload(local, "#entryRoll", merged);
  await local.click("#acceptRoll");
  assert.equal(await n(local), "3");
  await upload(local, "#gatePicture", pass);
  await waitResult(local, "repeat");
  assert.match(await feedback(local), /Maya Chen/);
  // A reset between sessions must be reviewable and recoverable. Check that
  // restoring the times after a save includes the original clock values.
  await local.click("#resetRoll");
  await local.keyboard.press("Escape");
  assert.equal(await n(local), "3");
  const times = () =>
    local
      .locator(".guestClock time")
      .evaluateAll((list) => list.map((t) => t.dateTime));
  const originalTimes = await times();
  await local.click("#resetRoll");
  await local.click("#acceptRoll");
  assert.equal(await n(local), "0");
  await save(local, "saveRoll", "empty.xlsx");
  await local.click(".gateUndo");
  assert.deepEqual(await times(), originalTimes);
  assert.equal(await n(local), "3");
  assert.ok(await local.locator("#rollWarning.pending").isVisible());
  await local.click("#closeDoor");
  assert.equal(await local.inputValue("#raw"), "");
  // Discover new sign-ups without forgetting valid earlier check-ins.
  await desk.fill("#entryFields .field-text input", "Juniper");
  await desk.locator("#entryFields .entryTiles label").first().click();
  await desk.click("#entrySave");
  await desk.click("#entryPrint");
  await desk.click("#labelRoll");
  assert.equal(await n(desk), "2");
  await typed(desk, "A-009");
  assert.match(await feedback(desk), /Juniper/);
  assert.equal(await n(desk), "3");
  // Reassigning the same number must never transfer the old arrival time.
  await desk.click("#closeDoor");
  await desk.click("#layoutClose");
  await desk.fill("#entrySearch", "A-003");
  await desk.click(".entryRecord .bar button:first-child");
  await desk.fill("#entryFields .field-text input", "Maxine");
  await desk.click("#entrySave");
  await desk.click("#entryRoll");
  await desk.waitForSelector("#rollReview[open]");
  await desk.keyboard.press("Escape");
  assert.equal(await n(desk), "3");
  await typed(desk, "A-003");
  assert.match(await feedback(desk), /Maya Chen/);
  await desk.click("#closeDoor");
  await desk.click("#entryRoll");
  await desk.click("#acceptRoll");
  assert.equal(await n(desk), "0");
  await typed(desk, "A-003");
  assert.match(await feedback(desk), /Maxine/);
  assert.equal(await n(desk), "1");
  // A real video element receives a controlled canvas stream. Check normal
  // closure and the race when the user closes before permission resolves.
  if (engine === chromium) {
    const live = await open(base + "#arrivals", 1150);
    await live.evaluate(
      (uri) => Object.assign(testCamera, { pass: uri, mode: "allow" }) && true,
      "data:image/png;base64," + readFileSync(pass).toString("base64"),
    );
    await live.click("#gateCamera");
    await waitResult(live, "new");
    assert.match(await feedback(live), /Maya Chen/);
    assert.equal(await live.evaluate(() => testCamera.calls[0].audio), false);
    await live.click("#closeDoor");
    await live.waitForFunction(() => !testCamera.streams[0].active);
    await live.click("#entryRoll");
    await live.evaluate(() => (testCamera.mode = "wait"));
    await live.click("#gateCamera");
    await live.waitForFunction(() => !!testCamera.resume);
    await live.click("#closeDoor");
    await live.evaluate(() => testCamera.resume());
    await live.waitForFunction(
      () =>
        testCamera.streams.length === 2 &&
        !testCamera.streams.some((s) => s.active),
    );
    assert.equal(
      await live.evaluate(() => document.getElementById("gateFeed").srcObject),
      null,
    );
  }
  assert.deepEqual(contacts, []);
  assert.deepEqual(errors, []);
  execFileSync("python", ["test/arrival.py", first, second, merged], {
    stdio: "inherit",
  });
  console.log(
    engine.name(),
    "Exact passes matched across desks, image and saved app. Repeats and mismatched lists left the totals intact.",
  );
} finally {
  await b.close();
}
