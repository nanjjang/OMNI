// Capture the product with its actual inputs and downloads. Only the camera,
// captions, cursor rings and title cards are added in the recording stage.
// Run node verify-labels.js first to produce the standalone badge maker.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { renderSVG } from "uqr";
import assert from "node:assert/strict";

const ko = process.argv.includes("--ko"),
  proof = process.argv.includes("--proof");
const tr = (en, kr) => (ko ? kr : en),
  lang = tr("en", "ko");
const base = "work/film-" + lang + "/";
mkdirSync(base, { recursive: true });
const b = await chromium.launch();
const scenes = {};
try {
  const ctx = await b.newContext({
    deviceScaleFactor: 2,
    viewport: { width: 1350, height: 990 },
    locale: tr("en-US", "ko-KR"),
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const app = await ctx.newPage();
  app.setDefaultTimeout(7000);
  await app.goto(pathToFileURL("dist/index.html").href + "#badges");
  await app.evaluate(() => document.fonts.ready);
  const roster = await app.inputValue("#raw");
  const logo = await app.locator(".brand").innerHTML();
  const style = await app.evaluate(() =>
    ["typefaces", "labelPaper"]
      .map((id) => document.getElementById(id).textContent)
      .join("\n"),
  );
  const covers = [];
  for (const [color, i] of [
    ["coral", 0],
    ["indigo", 1],
    ["jade", 2],
  ]) {
    if (i) await app.click("#cardNext");
    await app.click('[data-color="' + color + '"]');
    covers.push(await app.locator("#proofCard").innerHTML());
  }
  await app.goto(pathToFileURL("work/Visitor-Badges.html").href);
  await app.evaluate(() => document.fonts.ready);
  async function capture(name, selector, target) {
    const source = app.locator(selector);
    const box = await source.boundingBox();
    const scale = Math.min(1128 / box.width, 790 / box.height);
    const width = box.width * scale,
      height = box.height * scale;
    const left = (1280 - width) / 2,
      top = 725 - height / 2;
    const pos = target ? await app.locator(target).boundingBox() : null;
    scenes[name] = {
      width,
      height,
      left,
      top,
      x: pos ? left + (pos.x + pos.width * 0.65 - box.x) * scale : 0,
      y: pos ? top + (pos.y + pos.height * 0.65 - box.y) * scale : 0,
    };
    await source.screenshot({
      path: base + name + ".png",
      animations: "disabled",
    });
  }
  await capture("empty", ".source", "#raw");
  await app.fill("#raw", roster);
  await capture("paste", ".source", "#tableView");
  await app.click("#tableView");
  await capture("list", ".source");
  await capture("answers", ".result", "#printCards");
  await app.click("#printCards");
  await app.click('[data-color="indigo"]');
  await capture("blue", "#labels", '[data-color="jade"]');
  await app.click('[data-color="jade"]');
  await capture("jade", "#labels", "#cardHeading");
  await app.fill("#cardHeading", tr("COMMUNITY DAY", "커뮤니티 데이"));
  await capture("header", "#labels", "#cardNext");
  await app.click("#cardNext");
  await capture("next", "#labels", "#saveSheets");
  const done = app.waitForEvent("download");
  await app.click("#saveSheets");
  await (await done).saveAs(base + "sheets.html");
  await app.goto(pathToFileURL(base + "sheets.html").href);
  await app.evaluate(() => document.fonts.ready);
  assert.equal(await app.locator(".printQR").count(), 8);
  assert.equal(await app.locator(".printCode").nth(5).innerText(), "K-061");
  await capture("page", ".labelPage");
  await ctx.close();
  const url = "https://nanjjang.github.io/OMNI/#badges";
  const qr = renderSVG(url, { border: 4, ecc: "Q", pixelSize: 12 });
  const stills = Object.entries(scenes)
    .map(
      ([id, b]) =>
        '<img class="shot" id="' +
        id +
        '" src="' +
        id +
        '.png" style="width:' +
        b.width +
        "px;height:" +
        b.height +
        "px;left:" +
        b.left +
        "px;top:" +
        b.top +
        'px">',
    )
    .join("");
  const cardStack = covers
    .map((c, i) => '<div class="cover" id="cover' + i + '">' + c + "</div>")
    .join("");
  const html =
    '<!doctype html><html lang="' +
    lang +
    '"><meta charset="utf-8"><style>' +
    style +
    "\n" +
    readFileSync("demo-print.css", "utf8") +
    "</style><body><main><header><strong>" +
    logo +
    '</strong><div id="counter">PRINT STUDIO</div></header><h1 id="title"></h1><p id="caption"></p>' +
    stills +
    cardStack +
    '<div id="qrLink">' +
    qr +
    '<span>nanjjang.github.io/OMNI/#badges</span></div><div id="ring"></div><footer><span>github.com/nanjjang/OMNI</span><b>MIT</b></footer><div id="bar"></div></main></body></html>';
  writeFileSync(base + "stage.html", html);
  const stage = await b.newPage({ viewport: { width: 1280, height: 1280 } });
  await stage.goto(pathToFileURL(base + "stage.html").href);
  await stage.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
  });
  const titles = [
    [
      0,
      tr("One list. Eight badges.", "명단 하나로 명찰 여덟 장."),
      tr(
        "Printable QR badges, made on your device.",
        "내 기기에서 만드는 인쇄용 QR 명찰.",
      ),
      "PRINT STUDIO",
    ],
    [
      3,
      tr("Paste a guest list.", "명단을 붙여넣으세요."),
      tr(
        "Start with names, teams, cities and codes.",
        "이름과 팀, 도시, 코드가 들어 있는 표를 준비하세요.",
      ),
      "01   /   04",
    ],
    [
      7.5,
      tr("Open Labels.", "라벨을 여세요."),
      tr(
        "Each row becomes a separate badge.",
        "표의 각 행이 한 사람의 명찰이 됩니다.",
      ),
      "02   /   04",
    ],
    [
      10.5,
      tr("Make it yours.", "행사에 맞게 꾸미세요."),
      tr(
        "Set a color, a header and the QR field.",
        "강조색과 상단 문구, QR에 넣을 열을 고르세요.",
      ),
      "03   /   04",
    ],
    [
      17,
      tr("Print or save a sheet.", "인쇄하거나 저장하세요."),
      tr(
        "A4 or US Letter. The HTML file works offline.",
        "A4와 레터 용지를 지원해요. HTML 파일은 오프라인에서도 열려요.",
      ),
      "04   /   04",
    ],
    [
      22,
      tr("Try it in your browser.", "직접 만들어 보세요."),
      tr(
        "Scan to open the demo. No account required.",
        "QR을 스캔하면 가입 없이 예시가 열려요.",
      ),
      "OPEN SOURCE",
    ],
  ];
  const cuts = [
    [0, "intro"],
    [3, "empty"],
    [4.25, "paste"],
    [6, "list"],
    [7.5, "answers"],
    [10.5, "blue"],
    [12, "jade"],
    [13.5, "header"],
    [15.25, "next"],
    [18.5, "page"],
    [22, "qrLink"],
  ];
  await stage.evaluate(
    ({ titles, cuts, scenes }) => {
      const $ = (id) => document.getElementById(id);
      const animations = [];
      const add = (el, frames, start, duration) => {
        const animation = el.animate(frames, {
          duration: duration * 1000,
          fill: "both",
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        });
        animation.pause();
        animations.push({ animation, start });
      };
      const arrivals = [3, 7.5, 10.5, 18.5, 22];
      for (const [start, id] of cuts)
        if (arrivals.includes(start)) {
          add(
            $(id),
            [
              { opacity: 0, transform: "translateY(22px) scale(.975)" },
              { opacity: 1, transform: "none" },
            ],
            start,
            0.48,
          );
        }
      for (let i = 0; i < 3; i++) {
        const angle = [-10, 0, 10][i],
          dx = [-245, 0, 245][i],
          dy = [20, -60, 20][i];
        const end =
          "translate(" +
          dx +
          "px," +
          dy +
          "px) rotate(" +
          angle +
          "deg) scale(1.9)";
        add(
          $("cover" + i),
          [
            { opacity: 0, transform: "translate(0,20px) scale(1.94)" },
            { opacity: 1, transform: end },
          ],
          i * 0.08,
          0.75,
        );
      }
      const captions = [$("title"), $("caption")].map((el) => {
        const a = el.animate(
          [
            { opacity: 0, transform: "translateY(17px)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 430,
            fill: "both",
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
          },
        );
        a.pause();
        return a;
      });
      const ring = $("ring").animate(
        [
          { opacity: 1, transform: "translate(-50%,-50%) scale(.65)" },
          {
            opacity: 0.55,
            transform: "translate(-50%,-50%) scale(1.16)",
            offset: 0.55,
          },
          { opacity: 0, transform: "translate(-50%,-50%) scale(1.5)" },
        ],
        {
          duration: 500,
          fill: "both",
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        },
      );
      ring.pause();
      window.seek = (t) => {
        const [since, headline, description, counter] = titles.findLast(
          (row) => row[0] <= t,
        );
        const [start, id] = cuts.findLast((row) => row[0] <= t);
        const left = cuts.find((row) => row[0] > t)?.[0] - t;
        $("title").textContent = headline;
        $("caption").textContent = description;
        $("counter").textContent = counter;
        for (const layer of document.querySelectorAll(".shot,#qrLink,.cover"))
          layer.style.visibility =
            layer.id === id ||
            (id === "intro" && layer.classList.contains("cover"))
              ? "visible"
              : "hidden";
        for (const { animation, start } of animations)
          animation.currentTime =
            Math.max(0, t - start + (t < 3 ? 0.22 : 0)) * 1000;
        captions.forEach(
          (a, i) =>
            (a.currentTime =
              Math.max(0, t - since - i * 0.07 + (since === 0 ? 0.4 : 0)) *
              1000),
        );
        const focus = scenes[id];
        $("ring").style.visibility =
          focus?.x && left <= 0.5 ? "visible" : "hidden";
        if (focus?.x) {
          $("ring").style.left = focus.x + "px";
          $("ring").style.top = focus.y + "px";
          ring.currentTime = Math.max(0, 0.5 - left) * 1000;
        }
        $("bar").style.transform = "scaleX(" + t / 26 + ")";
      };
    },
    { titles, cuts, scenes },
  );
  const samples = [
    1, 3.72, 5.32, 6.7, 9.25, 11.68, 12.75, 14.35, 16.4, 17.87, 20.1, 24,
  ];
  if (proof) {
    for (const [i, t] of samples.entries()) {
      await stage.evaluate((t) => window.seek(t), t);
      await stage.screenshot({ path: base + "proof-" + i + ".png" });
    }
  } else {
    const movie = spawn(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-r",
        "30",
        "-c:v",
        "png",
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "15",
        "-movflags",
        "+faststart",
        base + "visual.mp4",
      ],
      { stdio: ["pipe", "ignore", "inherit"], windowsHide: true },
    );
    const closed = once(movie, "close");
    for (let frame = 0; frame < 780; frame++) {
      await stage.evaluate((t) => window.seek(t), frame / 30);
      const image = await stage.screenshot({ type: "png" });
      if (!movie.stdin.write(image)) await once(movie.stdin, "drain");
      if (frame % 150 === 0) console.log(lang, "frame", frame);
    }
    movie.stdin.end();
    const [status] = await closed;
    if (status !== 0) throw Error("Film encoding failed");
  }
} finally {
  await b.close();
}
