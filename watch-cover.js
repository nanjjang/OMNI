// Open Graph previews use the live workbook and computed pickup, with the
// controls printed at a larger size for small social cards.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const b = await chromium.launch();
try {
  for (const ko of [false, true]) {
    const folder = ko ? "docs/watch-ko/" : "docs/watch/";
    const c = await b.newContext({
      offline: true,
      viewport: { width: 1200, height: 630 },
      locale: ko ? "ko-KR" : "en-US",
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    const p = await c.newPage();
    await p.goto(pathToFileURL(folder + "index.html").href);
    await p.check("input[name=Desk][value=reply]");
    await p.waitForFunction(() =>
      document.getElementById("verified").textContent.includes("F11"),
    );
    assert.match(await p.innerText(".ticket"), /10:30/);
    await p.evaluate((ko) => {
      const brand = document.querySelector(".brand");
      const aside = document.createElement("article");
      const row = document.createElement("div");
      row.className = "eyebrow";
      row.textContent = ko ? "주문 0460   /   부산" : "ORDER 0460   /   BUSAN";
      const board = document.createElement("section");
      board.append(
        row,
        document.getElementById("fields"),
        document.querySelector(".ticket"),
      );
      const title = document.createElement("h1"),
        highlight = document.createElement("span");
      highlight.textContent = ko ? "둘이 고쳤다면?" : "the same cell.";
      title.append(ko ? "같은 셀을" : "Two people edit", highlight);
      const caption = document.createElement("p");
      caption.textContent = ko
        ? "어느 값을 남길지 직접 골라 보세요."
        : "Pick what stays in your Excel copy.";
      const badge = document.createElement("b");
      badge.className = "watch";
      badge.append(
        document.querySelector("#play svg"),
        ko ? "30초 영상과 엑셀 예제" : "30s film + live workbook",
      );
      aside.append(brand, title, caption, badge);
      document.body.replaceChildren(aside, board);
    }, ko);
    await p.addStyleTag({
      content:
        "body{width:1200px;height:630px;background:radial-gradient(ellipse 580px 560px at 84% 58%,#303373,transparent),radial-gradient(circle,#273255 1px,transparent 1.4px) center/26px 26px,#10152e;display:grid;grid-template-columns:1fr 526px;align-items:center;padding:0 64px;color:white}" +
        ".brand{font-size:32px;gap:10px}.brand svg{width:44px;height:44px}.brand path:last-child{fill:#d1ceff}" +
        "h1,:lang(en) h1{font-size:62px;line-height:1.17;font-weight:840;letter-spacing:-.055em;margin:59px 0 20px} h1 span{display:block;color:#76f6d7}" +
        ":lang(ko) h1{font-size:65px} p{font-size:24px;color:#c5cfef;letter-spacing:-.024em;font-weight:650}" +
        ".watch{margin-top:51px;background:#fff;color:#151a34;display:inline-flex;align-items:center;gap:12px;padding:13px 23px;border-radius:30px;font-size:20px}.watch svg{fill:#493cee;stroke:#493cee}" +
        "section{background:#fafaff;color:#151a34;border-radius:27px;padding:32px 33px 35px;box-shadow:0 25px 34px #01082042}" +
        ".eyebrow{font:680 17px var(--mono);white-space:pre;border-bottom:1px solid #dddfee;padding-bottom:18px}" +
        "#fields{margin:22px 0 24px;gap:25px} legend strong{font-size:19px}.origin,.both,.from{font-size:16px}.pair label{min-height:68px} .pair b{font-size:26px}.ticket{min-height:89px}",
    });
    await p.evaluate(() => document.fonts.ready);
    const fit = await p.evaluate(() =>
      [...document.querySelectorAll("h1,article,section")].every(
        (x) =>
          x.scrollWidth <= x.clientWidth + 1 &&
          x.getBoundingClientRect().bottom <= 630,
      ),
    );
    assert.ok(fit, "Keep the title and all controls inside the social crop");
    await p.screenshot({ path: folder + "cover.png" });
    await c.close();
  }
} finally {
  await b.close();
}
