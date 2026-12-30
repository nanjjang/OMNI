// A viewer's choice must survive the real Studio transition. Verify that
// the film and Studio independently produce the same workbook, and an
// unrelated comparison cannot inherit sample approvals. Run with a Pages
// URL or --kit to exercise the actual released archive.
import { chromium, firefox, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import { watchPages } from "./watch-build.js";
import { read } from "./engine.js";

const engine = { webkit, firefox }[process.argv[3]] || chromium;
const browse = await engine.launch();
const fromKit = process.argv[2] === "--kit";
const web = process.argv[2] && !fromKit ? process.argv[2] : null;
const root = "work/watch-" + engine.name() + "/";
const issues = [];
mkdirSync(root + "ko", { recursive: true });
mkdirSync(root + "en", { recursive: true });
async function local() {
  const bundled = fromKit
    ? unzipSync(readFileSync("work/OMNI-Handoff-Kit.zip"))
    : null;
  const pages = await watchPages();
  for (const [lang, copy] of Object.entries(pages)) {
    const files = {
      "Watch.html": Buffer.from(copy.offline),
      "Pickup-Review.html": Buffer.from(copy.reply),
    };
    for (const media of ["film.mp4", "poster.webp"])
      files[media] = readFileSync(copy.folder + media);
    for (const [name, data] of Object.entries(files)) {
      const rel = lang + "/" + name;
      if (bundled)
        assert.deepEqual(
          Buffer.from(bundled[rel]),
          data,
          rel + " differs in the released kit",
        );
      writeFileSync(root + rel, bundled ? bundled[rel] : data);
    }
  }
  const app = readFileSync("dist/index.html");
  if (bundled)
    assert.deepEqual(
      Buffer.from(bundled["OMNI.html"]),
      app,
      "Kit contains an older Studio",
    );
  writeFileSync(root + "OMNI.html", bundled ? bundled["OMNI.html"] : app);
  return pathToFileURL(root + "ko/Watch.html").href;
}
async function save(p, id, as) {
  const [d] = await Promise.all([p.waitForEvent("download"), p.click(id)]);
  await d.saveAs(root + as);
  return readFileSync(root + as);
}
try {
  const ctx = await browse.newContext({
    offline: !web,
    locale: "ko-KR",
    colorScheme: "dark",
    viewport: { width: 360, height: 760 },
    reducedMotion: "reduce",
  });
  ctx.setDefaultTimeout(10500);
  ctx.on("page", (p) => p.on("pageerror", (e) => issues.push(e.message)));
  if (!web)
    ctx.on("request", (r) => {
      if (/^https?:/.test(r.url())) issues.push(r.url().slice(0, 80));
    });
  const p = await ctx.newPage();
  await p.goto(web ? web + "watch-ko/" : await local());
  await p.waitForSelector("#save[href]");
  assert.deepEqual(
    await save(p, "#save", "original.xlsx"),
    readFileSync("examples/OMNI-Dispatch.xlsx"),
    "Unedited choice should return the exact original",
  );
  const movie = p.locator("video");
  // Some Linux Chromium builds have no H.264 decoder. On those machines
  // users must still be able to read the transcript and use the example.
  if (
    await movie.evaluate((m) =>
      m.canPlayType('video/mp4; codecs="avc1.64001F, mp4a.40.2"'),
    )
  ) {
    await movie.evaluate((m) => {
      m.textTracks[0].mode = "hidden";
    });
    await p.click('[data-start="12"]');
    await p.waitForFunction(() => {
      const v = document.querySelector("video");
      return (
        v.currentTime > 12.06 &&
        !v.paused &&
        v.readyState >= 2 &&
        Boolean(v.textTracks[0].activeCues?.[0])
      );
    });
    assert.match(
      await movie.evaluate((m) => m.textTracks[0].activeCues[0].text),
      /6개.*창구/,
    );
    const details = await movie.evaluate((m) => ({
      at: m.currentTime,
      width: m.videoWidth,
      height: m.videoHeight,
    }));
    assert.ok(
      // WebKit on Windows reports rendered dimensions rounded to CSS pixels.
      details.at < 16 &&
        details.width > 0 &&
        Math.abs(details.width * 1.25 - details.height) <= 1,
      "Seek to the conflict before the export " + JSON.stringify(details),
    );
    console.log(engine.name(), "Decoded and sought to the conflict", details);
  } else {
    await p.click("summary");
    assert.match(await p.innerText("aside ol"), /163바이트/);
    console.log(
      engine.name(),
      "No H.264 advertised. Verified Korean transcript fallback.",
    );
  }
  await p.check("[name=Desk][value=reply]");
  await p.waitForSelector("#save[href]");
  assert.ok(
    await movie.evaluate((m) => m.paused),
    "Choices should pause playback",
  );
  assert.match(await p.innerText(".ticket"), /West entrance/);
  await p.click("#language");
  await p.waitForSelector("html[lang=en] #save[href]");
  assert.ok(
    await p.isChecked("[name=Desk][value=reply]"),
    "Changing language lost your chosen desk",
  );
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  if (engine === chromium) {
    const check = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      check.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
  }
  // A user may change their mind while a copy is being parsed. The final
  // artifact must agree with the currently displayed choices.
  await p.evaluate(() => {
    for (const [field, choice] of [
      ["Units", "reply"],
      ["Desk", "local"],
      ["Units", "local"],
      ["Desk", "reply"],
    ]) {
      document
        .querySelector("[name=" + field + "][value=" + choice + "]")
        .click();
    }
  });
  for (const [i, units, desk] of [
    [1, "6", "B3"],
    [2, "8", "B3"],
    [3, "8", "A1"],
  ]) {
    if (i === 2) await p.check("[name=Units][value=reply]");
    if (i === 3) await p.check("[name=Desk][value=local]");
    await p.waitForSelector("#save[href]");
    const place = await p.innerText(".ticket");
    assert.ok(
      place.includes(units + " units") &&
        place.includes(desk === "A1" ? "North hall" : "West entrance"),
      place,
    );
    const download = await save(p, "#save", "exercise-" + i + ".xlsx");
    const [studio] = await Promise.all([
      p.waitForEvent("popup"),
      p.click("#continue"),
    ]);
    await studio.waitForSelector("#rvResult");
    assert.equal(await studio.isChecked(".rvConflict input"), units === "8");
    assert.equal(
      await studio.isChecked(".rvEdit:last-child input"),
      desk === "B3",
    );
    await studio.click("#rvApply");
    await studio.waitForSelector("#ccUse:enabled");
    assert.ok(await studio.isDisabled("#ccDownload"));
    await studio.check("#ccConsent");
    assert.deepEqual(
      await save(studio, "#ccDownload", "studio-" + i + ".xlsx"),
      download,
      "Film output disagrees with the Studio download",
    );
    if (i === 2) {
      await studio.click("#ccBack");
      studio.once("dialog", (d) => d.dismiss());
      await studio.click("#rvBack");
      assert.equal(
        await studio.locator(".rvEdit input:checked").count(),
        2,
        "Canceling preserves both selections",
      );
      studio.once("dialog", (d) => d.accept());
      await studio.click("#rvBack");
      await studio.click("#rvStart:enabled");
      await studio.waitForSelector("#rvResult");
      assert.equal(
        await studio.locator(".rvEdit input:checked").count(),
        0,
        "Sample selections must stop at the first review.",
      );
      assert.ok(await studio.isDisabled("#rvApply"));
    } else {
      await studio.click("#ccUse");
      await studio.waitForSelector("#ccDialog", { state: "hidden" });
      const actual = read(await studio.inputValue("#raw"));
      assert.deepEqual(actual.rows[9], [
        "0460",
        "K9-0004-OAK",
        "부산",
        units,
        "",
        desk,
      ]);
    }
    await studio.close();
  }
  assert.deepEqual(issues, []);
  console.log(
    engine.name(),
    "Original, desk only, both and units only agreed with Studio. Changing language retained choices, reviewing again cleared them.",
  );
} finally {
  await browse.close();
}
