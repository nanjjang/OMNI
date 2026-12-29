// Record a real workbook and replace its directory with a new sheet order.
// The surrounding titles, path animation and cursor use measured UI geometry.
import { read } from "./engine.js";
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";

const ko = process.argv.includes("--ko"),
  lang = ko ? "ko" : "en";
const tr = (en, kr) => (ko ? kr : en);
const proof = process.argv.includes("--proof");
const dir = "work/origin-film-" + lang + "/";
mkdirSync(dir, { recursive: true });
const b = await chromium.launch();
try {
  const width = 486;
  const ctx = await b.newContext({
    locale: tr("en-US", "ko-KR"),
    colorScheme: "light",
    viewport: { width, height: 1040 },
    deviceScaleFactor: 3,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await ctx.setOffline(true);
  await p.goto(pathToFileURL("dist/index.html").href + "#origin");
  await p.waitForSelector("#valueDetails[open]");
  await p.evaluate(() => document.fonts.ready);
  const fonts = await p.locator("#typefaces").textContent();
  const logo = await p.locator(".brand svg").evaluate((el) => el.outerHTML);
  const images = {};
  async function capture(id, selector, hotspots = {}, extra = {}) {
    await p.mouse.move(0, 0);
    await p
      .locator(selector)
      .first()
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    const bounds = async (s) => p.locator(s).first().boundingBox();
    const start = await bounds(selector);
    const end = extra.end ? await bounds(extra.end) : start;
    const pad = extra.pad || 0;
    const box = {
      x: Math.round(start.x - pad),
      y: Math.round(start.y - (extra.top ?? pad)),
      width: Math.round(start.width + pad * 2),
      height: Math.round(
        end.y +
          end.height -
          start.y +
          (extra.top ?? pad) +
          (extra.bottom ?? pad),
      ),
    };
    assert.ok(
      box.x >= 0 &&
        box.y >= 0 &&
        box.y + box.height <= 1040 &&
        box.x + box.width <= width,
      JSON.stringify([id, box]),
    );
    const marks = {};
    for (const [k, target] of Object.entries(hotspots)) {
      const a = await bounds(target);
      marks[k] = { x: a.x - box.x, y: a.y - box.y, w: a.width, h: a.height };
    }
    const bytes = await p.screenshot({
      path: dir + id + ".png",
      clip: box,
      animations: "disabled",
    });
    images[id] = {
      w: box.width,
      h: box.height,
      marks,
      url: "data:image/png;base64," + bytes.toString("base64"),
    };
  }
  const time = '[data-row="9"][data-col="2"]';
  const traceMarks = {
    left: "#detailRoute div:first-child",
    right: "#detailRoute div:last-child",
    action: "#detailReference",
    time: "#detailValue",
  };
  await p.click("#detailColumn");
  assert.equal(await p.innerText("#detailValue"), "09:00 to 10:00");
  await capture("trace", "#valueDetails", traceMarks);
  await p.click("#detailClose");
  async function exportRows() {
    const ready = p.waitForEvent("download");
    await p.click("#download");
    return read(readFileSync(await (await ready).path(), "utf8")).rows;
  }
  const original = await exportRows();
  await capture(
    "record",
    "#resultCells tr.isCurrent",
    { time },
    { top: 0, bottom: 0 },
  );
  await p.click(time);
  await p.click("#detailReference");
  await p.waitForSelector("#joinApply:enabled");
  const activeRow = '#joinRows tr[aria-current="true"]';
  assert.match(await p.innerText(activeRow), /0460/);
  assert.match(await p.innerText(activeRow), /A1 → #1/);
  const flowMarks = {
    from: ".joinFrom.joinCurrent",
    to: ".joinTo.joinCurrent",
    swap: "#joinSwap",
  };
  await p.click("#joinTitle");
  await capture("map", ".joinHead", flowMarks, { end: "#joinFlow" });
  const next = readFileSync("examples/pickup.csv", "utf8")
    .replace(/\r?\n/g, "\n")
    .trim()
    .replace("09:00 to 10:00", "17:30 to 18:30");
  assert.match(next.split("\n")[3], /^A1,17:30/);
  await p.click("#joinSwap");
  await p.fill("#joinPaste", next);
  await p.click("label[for=joinPaste]");
  await capture("paste", ".joinChoose", {
    run: "#joinRead",
    box: "#joinPaste",
  });
  await p.click("#joinRead");
  await p.waitForSelector("#joinApply:enabled");
  assert.match(await p.innerText(activeRow), /A1 → #3/);
  assert.match(await p.innerText(activeRow), /17:30/);
  await p.click("#joinTitle");
  await capture("changed", ".joinHead", flowMarks, { end: "#joinFlow" });
  await capture("accept", ".joinBottom", { go: "#joinApply" });
  await p.click("#joinApply");
  await p.waitForSelector(time);
  assert.equal(await p.textContent(time + " .dataValue"), "17:30 to 18:30");
  const selection = '#resultCells button[tabindex="0"]';
  for (const key of ["Home", "ArrowRight", "ArrowRight"])
    await p.press(selection, key);
  assert.equal(await p.getAttribute(time, "tabindex"), "0");
  await capture("newRecord", "#resultCells tr.isCurrent", { time });
  await p.click(time);
  assert.match(await p.innerText("#detailRoute"), /(row|행) 3\b/);
  await p.click("#detailColumn");
  await capture("newTrace", "#valueDetails", traceMarks);
  assert.deepEqual(errors, []);
  await p.click("#detailClose");
  const revised = await exportRows();
  const expected = original
    .filter((r) => r[2] === "09:00 to 10:00")
    .map((r) => r[0]);
  const changed = revised
    .filter((row, i) => row[2] !== original[i][2])
    .map((row) => row[0]);
  assert.equal(original[9][0], "0460");
  assert.equal(original.length, 12);
  assert.deepEqual(changed, expected);
  assert.deepEqual(
    revised,
    original.map(([order, label, when, where]) => [
      order,
      label,
      expected.includes(order) ? "17:30 to 18:30" : when,
      where,
    ]),
  );
  console.log(lang, "Only the five A1 windows changed", changed.join(", "));
  assert.equal(changed.length, 5);
  await ctx.close();
  const steps = [
    [
      0,
      tr("Why <em>09:00?</em>", "왜 <em>오전 9시일까?</em>"),
      tr(
        "Open the pickup time for order 0460.",
        "주문 0460의 수령 시간을 눌러 볼게요.",
      ),
      "record",
    ],
    [
      3,
      tr("Row 10 <em>→ row 1.</em>", "10행이 <em>1행으로?</em>"),
      tr(
        "The order points to desk A1 on another sheet.",
        "주문과 수령표에 같은 창구 번호 A1이 있어요.",
      ),
      "trace",
    ],
    [
      6.3,
      tr("Follow <em>desk A1.</em>", "<em>A1</em>을 따라가면"),
      tr(
        "Orders 0460 and 0603 share a pickup window.",
        "주문 0460과 0603은 수령 시간이 같아요.",
      ),
      "map",
    ],
    [
      9.3,
      tr("The schedule <em>changes.</em>", "<em>시간표</em>가 바뀌었어요."),
      tr(
        "Move A1 to row 3 and change its time to 17:30.",
        "A1은 이제 3행에 있고, 수령은 오후 5시 30분이에요.",
      ),
      "paste",
    ],
    [
      12.9,
      tr("Same desk. <em>New row.</em>", "줄이 바뀌어도 <em>A1.</em>"),
      tr(
        "OMNI matches A1 even when the list moves.",
        "창구 번호로 연결하니 순서가 바뀌어도 찾아요.",
      ),
      "changed",
    ],
    [
      15.8,
      tr("Five orders. <em>One edit.</em>", "<em>다섯 건</em>이 바뀌었어요."),
      tr(
        "All five A1 orders now show 17:30.",
        "A1 주문은 모두 오후 5시 30분으로 바뀌었어요.",
      ),
      "newTrace",
    ],
    [19.2, "", "", "end"],
  ];
  const duration = 22.5;
  const stage = await b.newPage({
    viewport: { width: 600, height: 750 },
    deviceScaleFactor: 2,
  });
  const css = readFileSync("demo-origin.css", "utf8");
  const icon = '<div class="brand">' + logo + "OMNI</div>";
  const ticks = Array.from(
    { length: 12 },
    (_, i) => '<path d="M50 10v5" transform="rotate(' + i * 30 + ' 50 50)"/>',
  ).join("");
  const clock =
    '<svg viewBox="0 0 100 100" fill="none" stroke="#91f4d7" stroke-width="3" stroke-linecap="round"><circle cx="50" cy="50" r="46" fill="#183342" stroke-width="2"/><g opacity=".68" stroke-width="2">' +
    ticks +
    '</g><path id="hour" d="M50 50H26" stroke-width="5"/><path id="hand" stroke-width="3.5" d="M50 50V20"/><circle cx="50" cy="50" r="3" fill="#fff" stroke="none"/></svg>';
  await stage.setContent(
    '<!doctype html><html lang="' +
      lang +
      '"><meta charset="UTF-8"><style>' +
      fonts +
      css +
      "</style><body><main>" +
      '<div id="mesh"></div><svg id="bg" width="600" height="750" fill="none"></svg>' +
      "<header>" +
      icon +
      '<div class="progress">' +
      steps.map(() => "<i></i>").join("") +
      "</div></header>" +
      "<section><h1></h1><p></p></section>" +
      '<div id="clock"><div class="clockFace">' +
      clock +
      "<b>09:00</b></div></div>" +
      Object.entries(images)
        .map(
          ([id, img]) => '<img alt="" id="' + id + '" src="' + img.url + '">',
        )
        .join("") +
      '<div id="focus" class="hit"></div><div id="focus2" class="hit"></div>' +
      '<svg id="flow" fill="none"><path stroke="#fff" opacity=".62" stroke-width="2.5" stroke-linecap="round" /></svg><div id="dot"></div>' +
      '<div id="end">' +
      icon +
      "<strong>" +
      tr("Try it on two sheets.", "시트 두 개로 시작해 보세요.") +
      "</strong><p>" +
      tr(
        "Open source  ·  Runs offline  ·  MIT",
        "오픈소스  ·  오프라인 실행  ·  MIT",
      ) +
      '</p><div class="link">nanjjang.github.io/OMNI/#origin</div></div>' +
      '<div id="pulse"></div><svg id="cursor" viewBox="0 0 32 39"><path d="M3 3L3 30L10 24L16 36L22 33L16 21L26 20Z" stroke="white" stroke-width="2.3" stroke-linejoin="round" fill="#131932"/></svg>' +
      "<footer><span>github.com/nanjjang/OMNI</span><span>" +
      tr("Local processing", "내 기기에서 처리") +
      "</span></footer></main></body></html>",
  );
  await stage.evaluate(
    async ({ steps, duration, images }) => {
      await Promise.all([...document.images].map((e) => e.decode()));
      const $ = (s) => document.querySelector(s);
      const set = (el, styles) => Object.assign(el.style, styles);
      const clamp = (t) => Math.min(1, Math.max(0, t));
      const ease = (t) => 1 - (1 - clamp(t)) ** 3;
      const soft = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
      const px = (n) => n + "px";
      const ns = "http://www.w3.org/2000/svg";
      const bg = Array.from({ length: 31 }, (_, i) => {
        const path = document.createElementNS(ns, "path");
        path.setAttribute("stroke", i < 17 ? "#858aff" : "#65fce5");
        path.setAttribute("stroke-width", "0.85");
        path.setAttribute(
          "opacity",
          String(0.13 + Math.sin((Math.PI * i) / 30) * 0.26),
        );
        $("#bg").append(path);
        return path;
      });
      const pulse = $("#pulse"),
        mouse = $("#cursor"),
        wire = $("#flow path"),
        dot = $("#dot");
      window.seek = (time) => {
        const index = steps.findLastIndex((s) => time >= s[0]);
        const [start, title, caption, id] = steps[index];
        const t = time - start,
          left = (steps[index + 1]?.[0] ?? duration) - time;
        const show = index === 0 ? 1 : ease(t / 0.32);
        const op = show * (id === "end" ? 1 : soft(left / 0.19));
        const final = id === "end";
        const titleNode = $("h1"),
          subtitle = $("p");
        titleNode.innerHTML = title;
        subtitle.textContent = caption;
        let font = parseFloat(getComputedStyle(titleNode).fontSize);
        titleNode.style.fontSize = "";
        font = parseFloat(getComputedStyle(titleNode).fontSize);
        while (titleNode.scrollWidth > 532 && font > 34) {
          titleNode.style.fontSize = px(--font);
        }
        set($("section"), {
          opacity: op,
          transform: "translateY(" + px((1 - show) * 15) + ")",
        });
        set($("#end"), {
          opacity: final ? op : 0,
          transform: "translateY(" + px((1 - show) * 14) + ")",
        });
        set($("header"), { opacity: final ? 0 : 1 });
        set($("footer"), { opacity: final ? 0 : 1 });
        [...document.querySelectorAll(".progress i")].forEach((e, i) =>
          e.style.setProperty(
            "--fill",
            clamp(
              (time - steps[i][0]) /
                ((steps[i + 1]?.[0] ?? duration) - steps[i][0]),
            ),
          ),
        );
        for (const [j, path] of bg.entries()) {
          const v = j / 30,
            slide = Math.sin(time * 0.72 + v * 2.65);
          const y = final ? 512 : 550;
          path.setAttribute(
            "d",
            "M-25 " +
              (y - 105 + v * 180 + slide * 48) +
              " C170 " +
              (y - 240 + v * 430 + slide * 70) +
              " 400 " +
              (y + 264 - v * 310 + slide * 114) +
              " 637 " +
              (y - 95 + v * 224),
          );
        }
        for (const el of document.images) set(el, { display: "none" });
        for (const el of [
          mouse,
          pulse,
          dot,
          wire,
          $("#focus"),
          $("#focus2"),
          $("#clock"),
        ])
          el.style.opacity = 0;
        if (final) return;
        function place(name, y, maxWidth = 526, maxHeight = 442, alpha = op) {
          const img = images[name],
            el = $("#" + name);
          const scale = Math.min(maxWidth / img.w, maxHeight / img.h);
          const x = (600 - scale * img.w) / 2;
          y = y - (scale * img.h) / 2 + 18 * (1 - show);
          set(el, {
            display: "block",
            opacity: alpha,
            left: px(x),
            top: px(y),
            width: px(scale * img.w),
          });
          return Object.fromEntries(
            Object.entries(img.marks).map(([key, m]) => [
              key,
              {
                x: x + scale * m.x,
                y: y + scale * m.y,
                w: scale * m.w,
                h: scale * m.h,
              },
            ]),
          );
        }
        function mark(
          rect,
          at,
          i = "",
          color = "#5b50ef",
          pad = 2,
          finish = left,
        ) {
          const u = ease((t - at) / 0.24);
          set($("#focus" + i), {
            left: px(rect.x - pad),
            top: px(rect.y - pad),
            width: px(rect.w + pad * 2),
            height: px(rect.h + pad * 2),
            opacity: u * soft(finish / 0.3) * op,
            borderColor: color,
            boxShadow: "0 0 0 3px " + color + "43",
            transform: "scale(" + (1 + (1 - u) * 0.11) + ")",
          });
        }
        function click(rect, at = 1, x = 0.68) {
          const u = soft(
            (t - at) / Math.min(1.04, Math.max(0.3, t + left - at - 0.62)),
          );
          const v = soft(1 - left / 0.36);
          const x0 = rect.x + rect.w * x + (1 - u) * (rect.x > 255 ? -84 : 48);
          const y0 =
            rect.y + rect.h * 0.64 + (1 - u) * 67 - Math.sin(u * Math.PI) * 24;
          set(mouse, {
            opacity: soft((t - at) / 0.3) * op,
            left: px(x0 - 3),
            top: px(y0 - 3),
            transform: "scale(" + (1 - 0.2 * Math.sin(v * Math.PI)) + ")",
          });
          set(pulse, {
            opacity: (1 - v) * (left < 0.36 ? 1 : 0),
            left: px(x0),
            top: px(y0),
            transform: "translate(-50%,-50%) scale(" + (0.15 + v) + ")",
          });
        }
        if (id === "record" || id === "newTrace") {
          const revised = id === "newTrace";
          $("#clock b").textContent = revised ? "17:30" : "09:00";
          $("#hour").setAttribute(
            "transform",
            "rotate(" + (revised ? 255 : 0) + " 50 50)",
          );
          set($("#clock"), {
            opacity: op,
            transform: "scale(" + (0.98 + 0.02 * ease(t / 0.7)) + ")",
          });
          $("#hand").setAttribute(
            "transform",
            "rotate(" +
              ((revised ? 180 : 0) - 360 * (1 - ease(t / 0.72))) +
              " 50 50)",
          );
          const r = place(revised ? "newRecord" : id, 495);
          mark(r.time, 0.4, "", "#8cffdc", 1);
          if (!revised) click(r.time, 0.95, 0.68);
        }
        if (id === "trace") {
          const m = place(id, 444);
          mark(m.left, 0.36, "", "#5851dd");
          mark(m.right, 0.89, "2", "#18a88a");
          click(m.action, 1.08);
        }
        if (id === "map" || id === "changed") {
          const m = place(id, id === "map" ? 424 : 375);
          const a = m.from,
            c = m.to,
            x = a.x + a.w,
            y = a.y + a.h / 2,
            u = c.x,
            v = c.y + c.h / 2;
          wire.setAttribute(
            "d",
            "M" +
              x +
              " " +
              y +
              "C" +
              (x + (u - x) * 0.46) +
              " " +
              y +
              " " +
              (u - (u - x) * 0.46) +
              " " +
              v +
              " " +
              u +
              " " +
              v,
          );
          const n = wire.getTotalLength(),
            pct = soft((t - 0.5) / 0.91);
          set(wire, {
            opacity: op,
            strokeDasharray: n,
            strokeDashoffset: n * (1 - pct),
          });
          const s = wire.getPointAtLength(n * pct);
          set(dot, {
            left: px(s.x - 4.5),
            top: px(s.y - 4.5),
            opacity: op * ease((t - 0.4) / 0.24) * soft((2 - t) / 0.47),
          });
          if (id === "map") click(m.swap, 1.32);
          else
            click(
              place("accept", 592, 526, 110, op * ease((t - 0.35) / 0.38)).go,
              1.1,
            );
        }
        if (id === "paste") {
          const m = place(id, 442);
          const last = {
            x: m.box.x + 7,
            y: m.box.y + m.box.h * 0.63,
            w: m.box.w - 14,
            h: m.box.h * 0.215,
          };
          mark(last, 0.56);
          click(m.run, 1.75);
        }
      };
    },
    {
      steps,
      duration,
      images: Object.fromEntries(
        Object.entries(images).map(([id, { w, h, marks }]) => [
          id,
          { w, h, marks },
        ]),
      ),
    },
  );
  await stage.evaluate(() => document.fonts.ready);
  for (const [i, [start]] of steps.entries()) {
    const at =
      start + Math.min(2.1, (steps[i + 1]?.[0] ?? duration) - start - 0.48);
    await stage.evaluate((at) => window.seek(at), at);
    await stage.evaluate(() => document.fonts.ready);
    const problem = await stage.evaluate(() =>
      [...document.querySelectorAll("h1,p,.link,#end strong")]
        .filter(
          (e) =>
            e.scrollWidth > e.clientWidth + 2 ||
            e.getBoundingClientRect().width > 565,
        )
        .map((e) => e.innerText),
    );
    assert.deepEqual(problem, []);
    if (proof) await stage.screenshot({ path: dir + "scene-" + i + ".png" });
  }
  if (!proof) {
    const fps = 30;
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
        "4",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "15",
        "-movflags",
        "+faststart",
        dir + "mute.mp4",
      ],
      { stdio: ["pipe", "ignore", "inherit"], windowsHide: true },
    );
    const closed = once(movie, "close");
    for (let i = 0; i < duration * fps; i++) {
      await stage.evaluate((t) => window.seek(t), i / fps);
      const shot = await stage.screenshot();
      if (!movie.stdin.write(shot)) await once(movie.stdin, "drain");
    }
    movie.stdin.end();
    assert.equal((await closed)[0], 0);
  }
} finally {
  await b.close();
}
