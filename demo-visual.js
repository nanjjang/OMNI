// Film the actual Studio editor and the downloaded, offline tool. Run after
// npm run build. Add --proof for still frames or --ko for the Korean version.
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";

const ko = process.argv.includes("--ko");
const proof = process.argv.includes("--proof");
const tr = (en, kr) => (ko ? kr : en);
const lang = tr("en", "ko");
const base = "work/visual-film-" + lang + "/";
mkdirSync(base, { recursive: true });
const b = await chromium.launch();
try {
  const ctx = await b.newContext({
    deviceScaleFactor: 2.5,
    viewport: { width: 1100, height: 1050 },
    locale: tr("en-US", "ko-KR"),
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(7000);
  await p.goto(pathToFileURL("dist/index.html").href + "#trace");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForSelector("#traceRows button");
  const style = await p.locator("#typefaces").textContent();
  const logo = await p.locator(".brand").innerHTML();
  const frames = {};
  async function shot(
    id,
    start,
    end,
    target,
    {
      pad = 0,
      head = pad,
      maxWidth = 630,
      maxHeight = 490,
      top = 280,
      limit = Infinity,
      bottom = 0,
    } = {},
  ) {
    await p.mouse.move(0, 0);
    const first = await p.locator(start).first().boundingBox();
    const last = await p
      .locator(end || start)
      .last()
      .boundingBox();
    const box = {
      x: Math.round(first.x - pad),
      y: Math.round(first.y - head),
      width: Math.round(Math.min(first.width + pad * 2, limit)),
      height: Math.round(last.y + last.height - first.y + head + pad + bottom),
    };
    const scale = Math.min(maxWidth / box.width, maxHeight / box.height);
    const w = box.width * scale,
      h = box.height * scale,
      x = 758 - w / 2,
      y = top - h / 2;
    const anchor = target
      ? await p.locator(target).first().boundingBox()
      : null;
    frames[id] = {
      x,
      y,
      w,
      h,
      target: anchor
        ? [
            x + (anchor.x - box.x + anchor.width * 0.78) * scale,
            y + (anchor.y - box.y + anchor.height * 0.64) * scale,
          ]
        : null,
    };
    await p.screenshot({
      path: base + id + ".png",
      clip: box,
      animations: "disabled",
    });
  }

  // Begin with a plausible mistake. In the fourth product code, the prefix
  // itself contains a digit, which "All digits" includes in the result.
  const mode = ".traceOperationHead select";
  await p.selectOption(mode, "digits");
  await p.click("#traceApply:enabled");
  const value = '#liveValue [data-part="1"]';
  assert.equal(await p.innerText(value), "203064");
  await shot("mistake", "#livePane", null, value);
  await p.click(value);
  assert.deepEqual(await p.locator("#traceOrigin mark").allTextContents(), [
    "2",
    "03064",
  ]);
  await shot("before", ".traceOriginal", ".traceOperation", mode, {
    pad: 16,
    head: 9,
    maxWidth: 530,
  });
  await p.selectOption(mode, "part");
  await p.waitForSelector("#traceApply:enabled");
  assert.deepEqual(await p.locator("#traceOrigin mark").allTextContents(), [
    "03064",
  ]);
  await shot("split", ".traceOriginal", ".traceOperation", null, {
    pad: 16,
    head: 9,
    maxWidth: 530,
  });
  await p.click("#traceFilter");
  assert.deepEqual(await p.locator("#traceRows .newValue").allTextContents(), [
    tr("#03064 · LIMA", "#03064 · 제주"),
  ]);
  await shot("check", ".visualCounts", "#traceRows", null, { pad: 16 });
  await p.click("#traceApply");
  await p.click("#pack");
  await p.fill("#toolTitle", tr("Warehouse labels", "창고 라벨"));
  const d = p.waitForEvent("download");
  await p.click("#confirm");
  const file = ko ? base + "labels.html" : "work/OMNI-Label-Desk.html";
  await (await d).saveAs(file);
  await ctx.setOffline(true);
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.inputValue("#raw"), "");
  await p.fill(
    "#raw",
    tr(
      "City,SKU\nOslo,A9-00007-RED-L\nParis,P5-0273-OS-11\nLisbon,K1-9903-GRY",
      "도시,상품코드\n강릉,A9-00007-RED-L\n전주,P5-0273-OS-11\n울산,K1-9903-GRY",
    ),
  );
  await p.click("#tableView");
  assert.equal(
    await p.innerText("#out"),
    tr(
      "#00007 · OSLO\n#0273 · PARIS\n#9903 · LISBON",
      "#00007 · 강릉\n#0273 · 전주\n#9903 · 울산",
    ),
  );
  await shot("input", "#sheet tr", "#sheet tr", null, {
    top: 166,
    maxHeight: 240,
    maxWidth: 580,
  });
  await shot("output", "#out", "#out > :last-child", null, {
    top: 400,
    maxHeight: 192,
    maxWidth: 580,
    limit: 358,
    bottom: 22,
  });
  await ctx.close();
  const stage = await b.newPage({ viewport: { width: 1120, height: 560 } });

  const story = [
    [
      0,
      tr("Find the", "숫자 하나가"),
      tr("extra digit.", "더 붙었어요."),
      tr(
        "Need #03064? Select the number in the preview.",
        "원하는 건 #03064예요. 숫자를 눌러 보세요.",
      ),
      "mistake",
    ],
    [
      3.1,
      tr("Trace it", "원본에서"),
      tr("to the SKU.", "찾아보세요."),
      tr(
        "“All digits” includes the 2 in A2.",
        "‘숫자만’은 A2의 2도 가져옵니다.",
      ),
      "before",
    ],
    [
      5.5,
      tr("Keep the", "두 번째"),
      tr("second part.", "부분만 써요."),
      tr(
        "Split on the dash. Keep the leading zero.",
        "하이픈으로 나누면 앞의 0도 남아요.",
      ),
      "split",
    ],
    [
      8.7,
      tr("Check", "바뀐 행을"),
      tr("the change.", "확인해요."),
      tr(
        "Only one row changes. The other six already match.",
        "일곱 줄 중 딱 한 줄만 달라져요.",
      ),
      "check",
    ],
    [
      11.9,
      tr("Reuse it", "인터넷 없이"),
      tr("offline.", "다시 써요."),
      tr(
        "Export a single HTML file. Open it with new data.",
        "HTML 하나로 저장한 뒤 새 표에 적용해요.",
      ),
      "input",
      "output",
    ],
  ];
  const stills = Object.entries(frames)
    .map(
      ([k, f]) =>
        '<img id="' +
        k +
        '" src="' +
        k +
        '.png" style="left:' +
        f.x +
        "px;top:" +
        f.y +
        "px;width:" +
        f.w +
        "px;height:" +
        f.h +
        'px">',
    )
    .join("");
  const css = readFileSync("demo-visual.css", "utf8");
  writeFileSync(
    base + "stage.html",
    '<!doctype html><html lang="' +
      lang +
      '"><meta charset="UTF-8"><style>' +
      style +
      css +
      "</style><main><header>" +
      logo +
      '</header><section><h1 id="title"></h1><p></p></section><footer>' +
      story.map(() => "<i></i>").join("") +
      "</footer><aside></aside>" +
      stills +
      '<div id="tap"></div><svg id="cursor" width="44" height="52" viewBox="0 0 44 52"><path fill="#12183b" stroke="#fff" stroke-width="3" stroke-linejoin="round" d="M3 3L7 42L16 32L24 48L32 44L23 28L38 27Z"/></svg></main>',
  );
  await stage.goto(pathToFileURL(base + "stage.html").href);
  await stage.evaluate(
    async ({ story, frames }) => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
      const $ = (s) => document.querySelector(s);
      const ease = (n) => 1 - (1 - Math.min(1, Math.max(0, n))) ** 3;
      window.seek = (t) => {
        const pos = story.findLastIndex(([start]) => start <= t);
        const [start, lead, accent, description, id, id2] = story[pos];
        const elapsed = t - start;
        const appear = pos === 0 ? 1 : ease(elapsed / 0.32);
        $("h1").innerHTML = lead + "<br><em>" + accent + "</em>";
        $("p").textContent = description;
        $("section").style.transform =
          "translateY(" + (1 - appear) * 14 + "px)";
        $("section").style.opacity = appear;
        [...document.querySelectorAll("footer i")].forEach(
          (el, i) => (el.className = pos === i ? "on" : ""),
        );
        for (const el of document.images) {
          const visible = id === el.id || id2 === el.id;
          const show = el.id === id2 ? ease((elapsed - 0.72) / 0.4) : appear;
          el.style.opacity = visible ? show : 0;
          el.style.transform = "translateY(" + (1 - show) * 22 + "px)";
        }
        const target = frames[id].target;
        const remaining = story[pos + 1]?.[0] - t;
        $("#cursor").style.opacity = 0;
        $("#tap").hidden = true;
        if (!target) return;
        const a = ease((elapsed - 0.35) / (pos === 0 ? 1.95 : 1.48)),
          pulse = ease((0.45 - remaining) / 0.5);
        const x = target[0] + (1 - a) * 145,
          y = target[1] + (1 - a) * 92;
        Object.assign($("#cursor").style, {
          opacity: ease((elapsed - 0.32) / 0.3),
          left: x - 3 + "px",
          top: y - 3 + "px",
          transform: "scale(" + (1 - 0.18 * Math.sin(pulse * Math.PI)) + ")",
        });
        $("#tap").hidden = !pulse;
        Object.assign($("#tap").style, {
          left: x + "px",
          top: y + "px",
          transform: "translate(-50%,-50%) scale(" + pulse + ")",
          opacity: 1 - pulse,
        });
      };
    },
    { story, frames },
  );
  for (const [i, [start]] of story.entries()) {
    await stage.evaluate(
      (t) => window.seek(t),
      start + (i === 0 ? 2.5 : i === 1 ? 1.89 : 1.6),
    );
    const wrapped = await stage.evaluate(
      () =>
        document.querySelector("h1").clientHeight > 134 ||
        document.querySelector("section").scrollWidth >
          document.querySelector("section").clientWidth + 1,
    );
    if (wrapped) console.log("Check wrapping", i);
    if (proof) await stage.screenshot({ path: base + "frame-" + i + ".png" });
  }
  if (!proof) {
    const fps = 20;
    const movie = spawn(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-r",
        String(fps),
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
        "14",
        "-movflags",
        "+faststart",
        "work/OMNI-Visual-" + lang + ".mp4",
      ],
      { stdio: ["pipe", "ignore", "inherit"], windowsHide: true },
    );
    const closed = once(movie, "close");
    for (let i = 0; i < 16 * fps; i++) {
      await stage.evaluate((t) => window.seek(t), i / fps);
      const pic = await stage.screenshot({ type: "png" });
      if (!movie.stdin.write(pic)) await once(movie.stdin, "drain");
    }
    movie.stdin.end();
    const [code] = await closed;
    if (code !== 0) throw Error("FFmpeg failed to encode the walkthrough");
  }
} finally {
  await b.close();
}
