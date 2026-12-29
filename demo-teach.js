// Recreate the release demo from real Studio screens. The opening diagram
// uses the predictions in the app. The last table runs in the downloaded
// mini app with the browser context offline. The renderer adds no audio.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { renderSVG } from "uqr";
import assert from "node:assert/strict";

const ko = process.argv.includes("--ko");
const proof = process.argv.includes("--proof");
const tr = (en, kr) => (ko ? kr : en);
const lang = tr("en", "ko");
const base = "work/teach-film-" + lang + "/";
mkdirSync(base, { recursive: true });
const b = await chromium.launch();
try {
  const ctx = await b.newContext({
    deviceScaleFactor: 2.5,
    viewport: { width: 1380, height: 1020 },
    locale: tr("en-US", "ko-KR"),
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(7000);
  await p.goto(pathToFileURL("dist/index.html").href + "#teach");
  await p.evaluate(() => document.fonts.ready);
  await p.locator(".teachAnswer").first().waitFor();
  const style = await p.locator("#typefaces").textContent();
  const logo = await p.locator(".brand").innerHTML();
  const suggestions = await p.locator(".teachAnswer bdi").allTextContents();
  const numbers = suggestions.map((value) => value.match(/\d+/)[0]);
  assert.deepEqual(numbers, ["203064", "03064", "2"]);
  const shots = {};
  const frame = async (
    id,
    from,
    to = from,
    width = 1100,
    height = 760,
    y = 728,
    target = null,
    pad = 0,
  ) => {
    const top = await p.locator(from).first().boundingBox();
    const bottom = await p.locator(to).last().boundingBox();
    const crop = {
      x: Math.round(top.x),
      y: Math.round(top.y),
      width: Math.round(id === "newOut" ? Math.min(top.width, 332) : top.width),
      height: Math.round(bottom.y + bottom.height - top.y + pad),
    };
    const scale = Math.min(width / crop.width, height / crop.height);
    const w = crop.width * scale,
      h = crop.height * scale;
    const x = (1280 - w) / 2,
      topEdge = y - h / 2;
    const anchor = target ? await target.boundingBox() : null;
    shots[id] = {
      x,
      y: topEdge,
      w,
      h,
      cursor: anchor
        ? [
            x + (anchor.x - crop.x + anchor.width * 0.74) * scale,
            topEdge + (anchor.y - crop.y + anchor.height * 0.32) * scale,
          ]
        : null,
    };
    await p.screenshot({
      path: base + id + ".png",
      clip: crop,
      animations: "disabled",
    });
  };
  const response = (value) =>
    p.locator(".teachAnswer").filter({ hasText: value });
  const branch = (id) =>
    frame(
      id,
      ".teachStage",
      ".teachStage",
      1060,
      756,
      716,
      id === "raw"
        ? null
        : response(
            id === "all" ? "#203064" : id === "part" ? "#03064" : "#816",
          ),
    );
  await frame("examples", ".teachEdit", "#teachAdd", 1040, 764, 727, null, 22);
  await branch("raw");
  await response("#203064").hover();
  await branch("all");
  await response("#03064").hover();
  await branch("part");
  await response("#03064").click();
  await response("#816").waitFor();
  await response("#816").hover();
  await branch("side");
  await response("#816").click();
  await p.waitForSelector("#teachApply:enabled");
  await p.mouse.move(1, 1);
  await frame("rule", ".teachPreview", "#teachMore", 1020, 752, 725, null, 25);
  await p.click("#teachApply");
  const verified = await p.innerText("#out");
  assert.ok(verified.includes("#03064") && verified.includes("#816"));
  await p.click("#pack");
  await p.fill("#toolTitle", tr("Shipment labels", "배송 라벨"));
  const save = p.waitForEvent("download");
  await p.click("#confirm");
  await (await save).saveAs(base + "labels.html");
  await ctx.setOffline(true);
  await p.goto(pathToFileURL(base + "labels.html").href);
  await p.evaluate(() => document.fonts.ready);
  const next = tr(
    "City,SKU\nOslo,A9-00007-RED-L\nParis,P5-0273-OS-11\nLisbon,K1-9903-GRY",
    "배송지,상품코드\n강릉,A9-00007-RED-L\n전주,P5-0273-OS-11\n울산,K1-9903-GRY",
  );
  await p.fill("#raw", next);
  await p.click("#tableView");
  const expected = tr(
    "#00007 · OSLO\n#0273 · PARIS\n#9903 · LISBON",
    "#00007 · 강릉\n#0273 · 전주\n#9903 · 울산",
  );
  assert.equal(await p.innerText("#out"), expected);
  await frame("newTable", "#sheet tr", "#sheet tr", 1070, 350, 525);
  await frame("newOut", "#out", "#out > :last-child", 1070, 332, 945, null, 24);
  await ctx.close();
  const url = "https://nanjjang.github.io/OMNI/#teach";
  const qr = renderSVG(url, { border: 4, ecc: "Q", pixelSize: 12 });
  const stills = Object.entries(shots)
    .map(
      ([id, { x, y, w, h }]) =>
        '<img alt="" id="' +
        id +
        '" class="shot" src="' +
        id +
        '.png" style="width:' +
        w +
        "px;height:" +
        h +
        "px;left:" +
        x +
        "px;top:" +
        y +
        'px">',
    )
    .join("");
  const cards = [...numbers]
    .reverse()
    .map(
      (v, i) =>
        '<div class="guess" id="guess' +
        i +
        '"><b>' +
        v +
        "</b><span>" +
        tr(
          ["First number", "Second part", "All digits"][i],
          ["첫 숫자 묶음", "두 번째 부분", "숫자만 모으기"][i],
        ) +
        "</span></div>",
    )
    .join("");

  const story = [
    [
      0,
      tr("Which digits belong here?", "어떤 숫자를 써야 할까요?"),
      tr(
        "One product code gives three possible labels.",
        "상품코드 하나에서 나오는 세 가지 답.",
      ),
      "01",
    ],
    [
      3.2,
      tr("Show OMNI two examples.", "예시 두 줄로 시작해요."),
      tr(
        "Type the labels you want. Leave the formula to OMNI.",
        "원하는 라벨을 적으면 규칙을 찾아줘요.",
      ),
      "02",
    ],
    [
      7,
      tr("Three possible answers.", "숫자가 갈리는 행을 찾아요."),
      tr(
        "Keep the middle part, including the first zero.",
        "가운데 번호를 앞자리 0까지 그대로.",
      ),
      "03",
    ],
    [
      11.4,
      tr("Count from which end?", "어디서부터 셀까요?"),
      tr(
        "An extra dash gives it away. Pick 816.",
        "구분자가 늘어났어요. 816을 고르세요.",
      ),
      "04",
    ],
    [
      14.4,
      tr("Check the other labels.", "다른 행도 확인해요."),
      tr(
        "Read the rule, then save it as an offline app.",
        "규칙을 확인하고 미니 앱으로 저장하세요.",
      ),
      "05",
    ],
    [
      17.6,
      tr("Drop in a new table.", "새 표에서도 그대로."),
      tr(
        "Switch the columns. The tool works offline.",
        "열 순서가 바뀌어도 인터넷 없이 작동해요.",
      ),
      "06",
    ],
    [
      20.8,
      tr("Try it yourself.", "직접 해보세요."),
      tr(
        "Scan to open the example in your browser.",
        "QR을 스캔하면 예시가 바로 열려요.",
      ),
      "07",
    ],
  ];
  const fork =
    '<svg viewBox="0 0 1024 260" id="paths" fill="none" stroke="#8c99ee" stroke-width="3"><path pathLength="1" d="M512 0 C512 143 142 87 142 260"/><path pathLength="1" d="M512 0 V260"/><path pathLength="1" d="M512 0 C512 143 882 87 882 260"/></svg>';
  const pointer =
    '<svg id="pointer" width="52" height="58" viewBox="0 0 52 58"><path stroke-linejoin="round" stroke-width="3" d="M4 4L47 35L27 36L16 53Z" stroke="#0f152d" fill="#fff"/></svg><div id="ripple"></div>';
  const html =
    '<!doctype html><html lang="' +
    lang +
    '"><meta charset="utf-8"><style>' +
    style +
    readFileSync("demo-teach.css", "utf8") +
    "</style><body><main><header><b>" +
    logo +
    '</b><span id="step"></span></header><h1 id="title"></h1><p id="intro"></p><div id="opener">' +
    fork +
    '<div id="sku">A<span>2</span>-<span>03064</span>-INK</div>' +
    cards +
    "</div>" +
    stills +
    '<div id="down">↓</div>' +
    pointer +
    '<div id="cta">' +
    qr +
    '<b>nanjjang.github.io/OMNI/#teach</b></div><footer><span>github.com/nanjjang/OMNI</span><b>OPEN SOURCE · MIT</b></footer><div id="line"></div></main></body></html>';
  writeFileSync(base + "stage.html", html);
  writeFileSync(base + "shots.json", JSON.stringify(shots));
  const stage = await b.newPage({ viewport: { width: 1280, height: 1280 } });
  await stage.goto(pathToFileURL(base + "stage.html").href);
  await stage.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
  });

  await stage.evaluate(
    ({ story, shots }) => {
      const $ = (id) => document.getElementById(id);
      const clamp = (v) => Math.max(0, Math.min(1, v));
      const ease = (t) => 1 - (1 - clamp(t)) ** 4;
      const date = (t, start, duration = 0.44) => ease((t - start) / duration);
      const enter = (el, v, dy = 40, scale = 0.03) => {
        el.style.opacity = v;
        el.style.transform =
          "translateY(" +
          (1 - v) * dy +
          "px) scale(" +
          (1 - (1 - v) * scale) +
          ")";
      };
      const show = (el, active) =>
        (el.style.visibility = active ? "visible" : "hidden");
      const from = (a, b, t) => a + (b - a) * t;
      const shotList = Object.keys(shots);
      const cursor = (t) => {
        const a = shots.all.cursor,
          b = shots.part.cursor,
          c = shots.side.cursor;
        if (t >= 11.4) return c;
        const initial = [a[0] + 162, a[1] + 67],
          v = date(t, 7.15, 0.87),
          z = date(t, 8.92, 0.7);
        return a.map(
          (num, i) =>
            from(from(initial[i], num, v), b[i], z) +
            (i === 0 ? 36 * Math.sin(z * Math.PI) : 0),
        );
      };
      const cuts = [
        [0, "opener"],
        [3.2, "examples"],
        [7, "raw"],
        [7.78, "all"],
        [9.06, "part"],
        [11.4, "side"],
        [14.4, "rule"],
        [17.6, "newTable"],
        [20.8, "cta"],
      ];
      window.seek = (t) => {
        const [since, title, intro, number] = story.findLast(
          ([from]) => t >= from,
        );
        const [start, id] = cuts.findLast(([from]) => t >= from);
        const age = t - since;
        $("title").textContent = title;
        $("intro").textContent = intro;
        $("step").textContent = "OMNI   /   " + number + "   OF   07";
        enter($("title"), date(age + (since ? 0 : 0.74), 0, 0.45), 24, 0);
        enter($("intro"), date(age + (since ? 0 : 0.74), 0.095, 0.45), 16, 0);
        $("line").style.transform = "scaleX(" + t / 24 + ")";
        show($("opener"), id === "opener");
        for (const [i, el] of [
          ...document.querySelectorAll(".guess"),
        ].entries()) {
          enter(el, date(t, 0.66 + 0.22 * i, 0.68), 54, 0.085);
        }
        enter($("sku"), date(t + 0.31, 0, 0.56), -18, 0.08);
        for (const path of document.querySelectorAll("#paths path"))
          path.style.strokeDashoffset = String(1 - date(t, 0.16, 1.03));
        for (const key of shotList) {
          const el = $(key);
          show(el, key === id || (id === "newTable" && key === "newOut"));
          if (key === "newOut") enter(el, date(age, 0.7));
          else if (["all", "part"].includes(key)) enter(el, 1);
          else
            enter(el, date(t, start, 0.44), 30, key === "side" ? 0.01 : 0.026);
        }
        show($("down"), id === "newTable");
        enter($("down"), date(age, 0.46, 0.42));
        show($("cta"), id === "cta");
        enter($("cta"), date(age, 0, 0.5), 30, 0.05);
        const point = t >= 7.15 && t < 14.4;
        const [x, y] = cursor(t);
        const tap = t < 11.4 ? 11 : 14;
        const progress = clamp((t - tap) / 0.38);
        const ring = $("ripple"),
          mouse = $("pointer");
        show(mouse, point);
        show(ring, point && progress > 0 && progress < 1);
        mouse.style.opacity =
          t < 11.4 ? date(t, 7.15, 0.25) : date(t, 11.4, 0.35);
        mouse.style.transform =
          "translate(" +
          (x - 4) +
          "px," +
          (y - 4) +
          "px) scale(" +
          (1 - Math.sin(progress * Math.PI) * 0.18) +
          ")";
        ring.style.transform =
          "translate(" +
          (x - 39) +
          "px," +
          (y - 39) +
          "px) scale(" +
          (0.26 + 1.35 * ease(progress)) +
          ")";
        ring.style.opacity = 1 - progress;
      };
      window.seek(0);
    },
    { story, shots },
  );
  const times = [1.8, 4.5, 8.2, 10.52, 12.5, 15.6, 19.63, 23.2];
  for (const [i, t] of times.entries()) {
    await stage.evaluate((t) => window.seek(t), t);
    const spill = await stage.evaluate(() =>
      ["title", "intro"].filter((id) => {
        const el = document.getElementById(id);
        return (
          el.clientHeight > parseFloat(getComputedStyle(el).lineHeight) + 2 ||
          el.scrollWidth > el.clientWidth + 1
        );
      }),
    );
    if (spill.length) console.log(lang, t, "Wrap in", spill);
    if (proof) await stage.screenshot({ path: base + "proof-" + i + ".png" });
  }
  if (!proof) {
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
        "-threads",
        "3",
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
    for (let frame = 0; frame < 720; frame++) {
      await stage.evaluate((t) => window.seek(t), frame / 30);
      const img = await stage.screenshot({ type: "png" });
      if (!movie.stdin.write(img)) await once(movie.stdin, "drain");
      if (frame % 180 === 0) console.log(lang, frame);
    }
    movie.stdin.end();
    const [status] = await closed;
    if (status !== 0) throw Error("Video encoding failed");
  }
} finally {
  await b.close();
}
