// Prove the public shell survives a failed rolling update, never persists
// the edited table and can actually run a tool in a new offline tab.
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { createServer } from "node:http";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import { publicFiles } from "./offline-build.js";
import { makeLink } from "./share.js";
import assert from "node:assert/strict";

const live = process.argv[2];
const server = createServer(serve);
const requests = [];
let broken = false;
function serve(req, res) {
  requests.push(req.url);
  const url = new URL(req.url, "http://localhost");
  const file = url.pathname.slice("/OMNI/".length) || "index.html";
  if (
    !url.pathname.startsWith("/OMNI/") ||
    ![...publicFiles, "offline.js"].includes(file)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    file.endsWith(".png")
      ? "image/png"
      : file.endsWith("js")
        ? "text/javascript"
        : file.endsWith("webmanifest")
          ? "application/manifest+json"
          : "text/html",
  );
  res.setHeader("Cache-Control", "no-store");
  let data = readFileSync("dist/" + file);
  if (broken && file === "offline.js")
    data = data.toString().replace(/"build":"[^"]+"/, '"build":"interrupted"');
  if (broken && file === "index.html")
    data = Buffer.from("<!doctype html>Partial deployment");
  res.end(data);
}
if (!live) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
}
const scope = live || "http://127.0.0.1:" + server.address().port + "/OMNI/";
const browser = await chromium.launch();
mkdirSync("work", { recursive: true });
try {
  const ctx = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1340, height: 810 },
    reducedMotion: "reduce",
  });
  const errors = [];
  ctx.on("page", (page) =>
    page.on("pageerror", (error) => errors.push(error.message)),
  );
  ctx.setDefaultTimeout(12000);
  const p = await ctx.newPage();
  await p.goto(scope + "?ref=visit");
  await p.click("#rawView");
  await p.fill("#raw", "SKU,Name\nKR-00427-QV,PRIVATE-ROW-310");
  await p.fill("#rule", "private-rule-598 {{SKU}}");
  await p.click("#offlineOpen");
  await p.waitForSelector("#offlineKeep:enabled");
  assert.deepEqual(
    await p.evaluate(async () => [
      (await navigator.serviceWorker.getRegistrations()).length,
      await caches.keys(),
    ]),
    [0, []],
  );
  if (!live) assert.deepEqual(requests, ["/OMNI/?ref=visit"]);
  const event = p.waitForEvent("download");
  await p.click("#offlineDownload");
  await (await event).saveAs("work/Saved-Studio.html");
  assert.doesNotMatch(
    readFileSync("work/Saved-Studio.html", "utf8"),
    /private-rule-598|PRIVATE-ROW-310/,
  );
  const file = await ctx.newPage();
  await file.goto(pathToFileURL("work/Saved-Studio.html").href + "#pieces");
  await file.click("#pieceApply");
  assert.equal(await file.innerText("#out"), "0042\n10527\n816\n03064\n225");
  assert.equal(await file.isVisible("#offlineOpen"), false);
  await file.close();
  await p.evaluate(async () => {
    await caches.open("omni.studio/unrelated/build");
    localStorage.setItem("omni:tool:1:kept", "known-value");
  });
  await p.click("#offlineKeep");
  await p.waitForSelector("#offlineDialog.offlineReady");
  await p.screenshot({ path: "work/offline.png" });
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  const saved = await p.evaluate(async () => {
    const [name] = (await caches.keys()).filter(
      (n) => !n.includes("unrelated"),
    );
    const cache = await caches.open(name);
    const contents = await (
      await cache.match(new URL("index.html", location.href))
    ).text();
    return {
      urls: (await cache.keys()).map((r) => r.url).sort(),
      personal: /private-rule-598|PRIVATE-ROW-310/.test(contents),
    };
  });
  assert.deepEqual(saved, {
    urls: publicFiles.map((f) => scope + f).sort(),
    personal: false,
  });
  console.log(
    "A clean portable Studio transformed new rows, and the cache contains only verified public assets.",
  );
  if (!live) {
    broken = true;
    await p.click("#offlineRefresh");
    await p.waitForSelector("#offlineRefresh:enabled");
    assert.match(await p.innerText("#offlineNotice"), /previous copy/);
    broken = false;
  }
  await ctx.setOffline(true);
  const replay = await ctx.newPage();
  await replay.goto(
    makeLink(
      {
        title: "Code",
        format: "txt",
        recipe: [{ name: "ID", template: "{{SKU|part:2:-}}" }],
      },
      scope,
    ),
  );
  await replay.fill("#raw", "SKU\nKR-00031-Z\nUS-8102-ICE-XL");
  assert.equal(await replay.innerText("#out"), "00031\n8102");
  assert.equal(await replay.isVisible("#offlineOpen"), false);
  await replay.close();
  const second = await ctx.newPage();
  await second.setViewportSize({ width: 320, height: 740 });
  await second.goto(scope + "index.html#pieces");
  await second.click("#pieceApply");
  assert.equal(await second.innerText("#out"), "0042\n10527\n816\n03064\n225");
  await second.click("#lang");
  await second.click("#night");
  await second.click("#offlineOpen");
  await second.waitForSelector("#offlineDialog.offlineReady");
  await second.screenshot({ path: "work/offline-ko.png" });
  assert.equal(
    await second.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("#offlineDialog").scrollWidth <=
          document.querySelector("#offlineDialog").clientWidth,
    ),
    true,
  );
  console.log(
    "A fresh offline tab replayed a shared recipe and a product example on the last complete build.",
  );
  await second.click("#offlineRemove");
  await second.waitForSelector("#offlineKeep:enabled");
  assert.deepEqual(
    await second.evaluate(async () => [
      await caches.keys(),
      localStorage.getItem("omni:tool:1:kept"),
      (await navigator.serviceWorker.getRegistrations()).length,
    ]),
    [["omni.studio/unrelated/build"], "known-value", 0],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Removing the copy offline preserved the unrelated cache and gallery entry.",
  );
} finally {
  await browser.close();
  if (!live) server.close();
}
