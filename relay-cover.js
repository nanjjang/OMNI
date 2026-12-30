// Create a linked poster from the actual two-edit view in the public form.
// The printed QR opens a fresh exercise, never a record.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { readCode } from "./qr-reader.js";
import { reviewMatrix } from "./review-codes.js";
import assert from "node:assert/strict";

const browser = await chromium.launch();
const url = "https://nanjjang.github.io/OMNI/#relay";
const code = reviewMatrix(url);
try {
  for (const ko of [false, true]) {
    const suffix = ko ? "-ko" : "";
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      colorScheme: "light",
      locale: ko ? "ko-KR" : "en-US",
      offline: true,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6500);
    await p.goto(pathToFileURL("docs/reply" + suffix + "/index.html").href);
    await p.click("#next");
    await p.fill("#field-1", "09:55");
    await p.fill("#field-3", ko ? "실험실 2" : "Lab 2");
    await p.click("#review");
    await p.waitForSelector("#summary");
    assert.match(await p.innerText("#delta"), /0058/);
    await p.setViewportSize({ width: 1200, height: 660 });
    await p.evaluate(
      async ({ ko, code }) => {
        await document.fonts.ready;
        const tr = (en, kr) => (ko ? kr : en);
        const brand = document.querySelector(".brand");
        const panel = document.querySelector("#summary");
        const sample = panel.cloneNode(true);
        await new Promise((done) => {
          panel.addEventListener("close", done, { once: true });
          panel.close();
        });
        const board = document.createElement("div");
        const label = document.createElement("span");
        label.textContent = tr("OFFLINE REVIEW", "오프라인 검토");
        label.className = "tag";
        brand.append(label);
        const graphic = document.createElement("div");
        graphic.className = "back";
        graphic.innerHTML =
          '<svg width="1200" height="660" viewBox="0 0 1200 660" fill="none"><defs><pattern id="ticks" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.25" fill="#9aa1ff" opacity=".4"/></pattern></defs><path d="M725 -20H1260V720H534L668 496Z" fill="url(#ticks)"/><path d="M595 -89C1060 68 1252 11 1157 204C1064 392 1149 552 1238 546" stroke="#5c69fd" stroke-width="46" opacity=".56"/><path d="M178 535H444Q582 535 631 411C650 363 645 332 618 341C593 349 590 406 685 422L803 440" stroke="#77eed6" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 12"/><path d="M655 95V127M639 111H671M1124 556V598M1103 577H1145" stroke="#95f9db" stroke-width="5" stroke-linecap="round"/></svg>';
        const title = document.createElement("h1");
        const line = document.createElement("span");
        line.textContent = tr("Reply with edits.", "고친 칸만 답장.");
        title.append(tr("Scan a schedule.", "시간표를 스캔하고"), line);
        const cue = document.createElement("div");
        cue.className = "cue";
        const qr = document.createElement("canvas");
        qr.id = "code";
        qr.width = qr.height = code.length * 4;
        const ctx = qr.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, qr.width, qr.height);
        ctx.fillStyle = "#111633";
        code.forEach((row, j) =>
          row.forEach((v, i) => {
            if (v) ctx.fillRect(i * 4, j * 4, 4, 4);
          }),
        );
        const action = document.createElement("div");
        const button = document.createElement("strong");
        const sub = document.createElement("small");
        button.textContent = tr("Try both sides", "한 기기로 체험하기");
        sub.textContent = tr("Scan to open the example", "카메라로 예제 열기");
        action.append(button, sub);
        cue.append(qr, action);
        board.append(brand, title, cue);
        document.body.replaceChildren(graphic, board, sample);
        const custom = document.createElement("style");
        custom.textContent = [
          "body{display:block;width:1200px;height:660px;background:radial-gradient(ellipse at 82% 44%,#363695 0,#191e49 46%,#101933 87%);color:white;overflow:hidden}",
          "body>div:nth-child(2){position:absolute;top:63px;left:70px}.back{position:absolute;inset:0;overflow:hidden}",
          ".brand{font-size:34px;gap:12px;line-height:1.3;letter-spacing:-.065em}.brand svg{width:44px;height:44px}.brand path:nth-child(1){fill:#9187ff}.brand path:nth-child(2){fill:#63f3ce}.brand path:nth-child(3){fill:white}",
          ".tag{display:block;padding-left:24px;border-left:2px solid #596087;margin-left:12px;font:650 17px/1.6 jetbrains-mono,'Malgun Gothic';color:#d6dcff;letter-spacing:.055em}",
          "body h1{margin:74px 0 0;font-size:68px;line-height:1.18;letter-spacing:-.059em;font-weight:820;white-space:nowrap}body:lang(ko) h1{font-size:65px;line-height:1.24;letter-spacing:-.065em}h1 span{display:block;color:#79f2d7}",
          ".cue{position:absolute;display:flex;align-items:center;gap:29px;top:355px;left:0}.cue canvas{border-radius:11px;flex-shrink:0}.cue div{display:flex;flex-direction:column;gap:8px;white-space:nowrap}.cue strong{font-size:29px;letter-spacing:-.038em}.cue small{font-size:20px;letter-spacing:-.016em;color:#c5d1fa;font-weight:590}",
          "#summary{display:flex;position:absolute;width:374px;max-height:unset;margin:0;left:724px;top:65px;transform:rotate(3deg);filter:drop-shadow(0 24px 39px #080e3040);box-shadow:12px 13px 0 -1px #9187ff,25px 26px 0 -2px #5150c8;overflow:hidden}",
          "#summary *{transition:none!important;animation:none!important}",
          "#summary .bar{padding:10px 14px}#summary .bar.end{gap:6px;padding:10px}#summary .end button{padding:8px;font-size:.84rem}#returnQR .icon{display:none}",
          "#summaryBody{padding:12px 14px;overflow:hidden}#summaryTitle{font-size:1.24rem}",
        ].join("");
        document.head.append(custom);
      },
      { ko, code },
    );
    await p.evaluate(() => document.fonts.ready);
    const rect = await p.locator("#summary").boundingBox();
    if (!rect || rect.x + rect.width > 1200 || rect.y + rect.height > 660)
      throw Error(JSON.stringify(rect));
    const changes = await p.innerText("#delta");
    assert.match(changes, /09:45/);
    assert.match(changes, /09:55/);
    assert.ok(changes.includes(ko ? "실험실 2" : "Lab 2"));
    const path = "docs/relay" + suffix + ".png";
    await p.screenshot({ path });
    const result = await p.evaluate(
      async (bytes) => {
        const image = await createImageBitmap(
          new Blob([new Uint8Array(bytes)], { type: "image/png" }),
        );
        const canvas = document.createElement("canvas");
        canvas.width = 720;
        canvas.height = 396;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(image, 0, 0, 720, 396);
        return Array.from(ctx.getImageData(20, 224, 145, 145).data);
      },
      Array.from((await import("node:fs")).readFileSync(path)),
    );
    assert.equal(
      readCode({
        data: Uint8ClampedArray.from(result),
        width: 145,
        height: 145,
      }),
      url,
    );
    console.log(path, "opens the practice session after downscaling.");
    await p.close();
  }
} finally {
  await browser.close();
}
