// A mail client may accept data files but not HTML. Take a JSON request
// from Studio to an isolated reader and back. A draft must survive a bad
// attachment, declining a replacement and a canceled close.
import { chromium, firefox, webkit } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { parseOriginalPage } from "./review-page-data.js";

const engine = { webkit, firefox }[process.argv[3]] || chromium;
const base = process.argv[2] || pathToFileURL("dist/index.html").href;
const dir = "work/inbox-" + engine.name() + "/";
mkdirSync(dir, { recursive: true });
const browser = await engine.launch();
const errors = [];
async function open(hash, small = false) {
  const p = await browser.newPage({
    viewport: small
      ? { width: 360, height: 780 }
      : { width: 1330, height: 825 },
    colorScheme: small ? "dark" : "light",
    locale: small ? "ko-KR" : "en-US",
    offline: base.startsWith("file:"),
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  if (base.startsWith("file:"))
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url().slice(0, 80));
    });
  await p.goto(base + hash);
  return p;
}
async function save(p, control, file) {
  const [d] = await Promise.all([p.waitForEvent("download"), control.click()]);
  const dest = dir + (file || d.suggestedFilename());
  await d.saveAs(dest);
  return dest;
}
try {
  const author = await open("#reply");
  await author.waitForSelector("#rvPageBody");
  const before = await author.inputValue("#intakeRaw");
  const note = "Use the room on level 2. <Room A> · 한글";
  await author.fill("#rmNote", note);
  await author.click("#rvPreview");
  const html = await save(author, author.locator("#rmSave"), "first.html");
  await author.click("#rvPreview");
  await author.selectOption("#rmFormat", "json");
  await author
    .frameLocator("#rmFrame")
    .locator("#field-3")
    .fill("preview only");
  const request = await save(author, author.locator("#rmSave"));
  assert.match(request, /\.omni\.review\.json$/i);
  const payload = readFileSync(request, "utf8");
  assert.doesNotMatch(payload, /Crew|Staff rehearsal|preview only|<script/i);
  assert.deepEqual(
    JSON.parse(payload),
    parseOriginalPage(readFileSync(html, "utf8")),
  );
  assert.doesNotMatch(
    await author.innerText("#rmInstructions"),
    /weather|East studio|level 2|0058/,
  );
  const p = await open("#inbox", true);
  const source = await p.inputValue("#raw");
  await p.setInputFiles("#riFile", request);
  const frame = p.frameLocator("#requestInbox iframe");
  assert.equal(await frame.locator("#note").textContent(), note);
  await frame.locator("#next").click();
  await frame.locator("#field-3").fill("Lab 2");
  await p.waitForSelector(".riStatus:visible");
  p.once("dialog", (d) => d.dismiss());
  await p.click("#riClose");
  await p.setInputFiles("#riFile", {
    name: "cut.json",
    mimeType: "application/json",
    buffer: Buffer.from(payload.slice(0, -1)),
  });
  await p.waitForSelector("#riError:visible");
  assert.equal(await frame.locator("#field-3").inputValue(), "Lab 2");
  await frame.locator("#review").click();
  const reply = await save(p, frame.locator("#download"), "my-reply.json");
  const diff = JSON.parse(readFileSync(reply, "utf8"));
  assert.deepEqual(diff.rows, [
    {
      id: ["0058"],
      changes: [{ field: "Room", from: "East studio", to: "Lab 2" }],
    },
  ]);
  await p.waitForSelector(".riStatus", { state: "hidden" });
  await frame.locator("#field-3").fill("Lab 3");
  await frame.locator("#file").setInputFiles(reply);
  await frame.locator("#replaceDraft").waitFor();
  await frame.locator("#keepDraft").press("Escape");
  await frame.locator("#replaceDraft").waitFor({ state: "hidden" });
  assert.equal(await frame.locator("#field-3").inputValue(), "Lab 3");
  await frame.locator("#load").click();
  await frame.locator("#file").setInputFiles(reply);
  await frame.locator("#loadDraft").click();
  await frame
    .locator("#announce")
    .filter({ hasText: "Reply loaded." })
    .waitFor({ state: "attached" });
  await p.waitForSelector(".riStatus", { state: "hidden" });
  assert.equal(await frame.locator("#field-3").inputValue(), "Lab 2");
  await p.click("#riClose");
  assert.equal(await p.inputValue("#raw"), source);
  await author.click("#rmUse");
  await author.setInputFiles("#rvOldFile", request);
  await author.setInputFiles("#rvNewFile", reply);
  await author.click("#rvStart:enabled");
  await author.click("#rvBulk");
  await author.click("#rvApply");
  const changed = await author.inputValue("#intakeRaw");
  assert.equal(
    changed,
    before.replace("Room: East studio\nCode: 0058", "Room: Lab 2\nCode: 0058"),
  );

  // A direct file open must not replace the table. A trusted request from
  // an earlier release can be read as data and rebuilt inside the same UI.
  const direct = await open("");
  const previous = await direct.inputValue("#raw");
  const [dialog] = await Promise.all([
    direct.waitForEvent("filechooser"),
    direct.click("#open"),
  ]);
  await dialog.setFiles(request);
  const embedded = direct.frameLocator("#requestInbox iframe");
  assert.equal(await embedded.locator("#note").textContent(), note);
  await direct.setInputFiles("#riFile", "docs/reply-ko/index.html");
  await direct.waitForFunction(
    () => document.getElementById("riName").textContent === "index.html",
  );
  assert.match(await embedded.locator("#title").textContent(), /워크숍/);
  await direct.click("#riClose");
  assert.equal(await direct.inputValue("#raw"), previous);
  await direct.keyboard.press("Control+k");
  await direct.fill("#query", "inbox");
  await direct.waitForSelector('#matches [aria-selected="true"]');
  await direct.keyboard.press("Enter");
  await direct.click("#riTry");
  await embedded.locator("#next").click();
  assert.match(await embedded.locator("#identifiers").textContent(), /0460/);
  assert.equal(await embedded.locator("#field-2").inputValue(), "5");
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    "The same scope was preserved through JSON, HTML, a restored reply and the source notes. Invalid replacements, Escape and reopening kept the correct draft and table.",
  );
} finally {
  await browser.close();
}
