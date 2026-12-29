// Capture two isolated offline desks. Only the demo calendar is fixed.
// Every pass, row, confirmation and workbook is produced by the app.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
const ko = process.argv.includes("--ko"),
  lang = ko ? "ko" : "en";
const tr = (en, kr) => (ko ? kr : en);
const proof = process.argv.includes("--proof");
const dir = "work/arrivals-film-" + lang + "/";
mkdirSync(dir, { recursive: true });
const suffix = ko ? "-ko" : "";
const b = await chromium.launch();
const width = 1300,
  height = 960,
  scale = 2;
const errors = [],
  contacts = [],
  images = {};
try {
  async function desk() {
    const ctx = await b.newContext({
      locale: tr("en-US", "ko-KR"),
      colorScheme: "light",
      viewport: { width, height },
      deviceScaleFactor: scale,
      reducedMotion: "reduce",
      timezoneId: "Asia/Seoul",
      offline: true,
    });
    ctx.setDefaultTimeout(11000);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) contacts.push(r.url().slice(0, 40));
    });
    await p.goto(pathToFileURL("dist/index.html").href + "#arrivals");
    await p.waitForSelector("#testArrival");
    await p.evaluate(() => document.fonts.ready);
    return p;
  }
  async function snap(p, name, selector, marks = {}, end = selector) {
    await p.mouse.move(1, 1);
    await p.evaluate(() => document.activeElement.blur());
    const box = (s) => p.locator(s).first().boundingBox();
    const start = await box(selector),
      last = await box(end);
    const x = Math.floor(start.x),
      y = Math.floor(start.y);
    const w = Math.ceil(start.x + start.width) - x,
      h = Math.ceil(last.y + last.height) - y;
    const points = {};
    for (const [k, t] of Object.entries(marks)) {
      const r = await box(t);
      points[k] = { x: r.x - x, y: r.y - y, w: r.width, h: r.height };
    }
    const viewport = p.viewportSize();
    assert.ok(
      x >= 0 && y >= 0 && x + w <= viewport.width && y + h <= viewport.height,
      JSON.stringify({ name, x, y, w, h }),
    );
    const bytes = await p.screenshot({
      clip: { x, y, width: w, height: h },
      path: dir + name + ".png",
      animations: "disabled",
    });
    images[name] = {
      w,
      h,
      points,
      url: "data:image/png;base64," + bytes.toString("base64"),
    };
  }
  async function pass(p, name, selector) {
    await p.waitForSelector(selector);
    const url = await p
      .locator(selector)
      .evaluate((c) => c.src || c.toDataURL());
    images[name] = { w: 1080, h: 1560, url, points: {} };
    writeFileSync(
      dir + name + ".png",
      Buffer.from(url.split(",")[1], "base64"),
    );
  }
  const at = (p, m) =>
    p.clock.setFixedTime(new Date("2026-04-15T09:" + m + ":00+09:00"));
  async function type(p, m, key) {
    await at(p, m);
    await p.fill("#gateCode", key);
    await p.press("#gateCode", "Enter");
    await p.waitForSelector("#gateFeedback[data-type=new]");
  }
  async function save(p, name) {
    const wait = p.waitForEvent("download");
    await p.click("#saveRoll");
    const path = dir + name + ".xlsx";
    await (await wait).saveAs(path);
    return path;
  }
  async function poster(p, name) {
    await p.mouse.move(1, 1);
    await p.evaluate(() => document.activeElement.blur());
    await p.screenshot({
      scale: "css",
      animations: "disabled",
      path: "work/" + name + suffix + ".png",
    });
  }
  const a = await desk();
  const fonts = await a.textContent("#typefaces");
  const logo = await a
    .locator(".brand svg")
    .first()
    .evaluate((e) => e.outerHTML);
  await pass(a, "maya", "#samplePass");
  await snap(a, "scan", ".doorScanner", {
    pass: "#samplePass",
    hit: "#testArrival b",
  });
  await at(a, 15);
  await a.click("#testArrival");
  await a.waitForSelector("#gateFeedback[data-type=new]");
  await snap(a, "first", "#gateFeedback");
  await poster(a, "arrivals");
  await at(a, 16);
  await a.click("#testArrival");
  await a.waitForSelector("#gateFeedback[data-type=repeat]");
  assert.equal(await a.textContent("#arrivedCount"), "1");
  await snap(a, "again", "#gateFeedback");
  await type(a, 17, "A-007");
  await a.click("#rollHere");
  const marks = { maya: ".guestRow:nth-child(1)", counter: ".rollCount" };
  await snap(a, "guestA", "#doorGuests", marks, "#guestRows");
  await snap(a, "actions", ".rollActions", {
    download: "#saveRoll",
    merge: "#mergeRoll",
  });
  const first = await save(a, "Desk-A");
  await a.click("#closeDoor");
  for (const [i, name] of [
    ["001", "ari"],
    ["007", "alex"],
  ]) {
    await a.fill("#entrySearch", "A-" + i);
    await a.click(".entryPass");
    await pass(a, name, "#passImage");
    await a.click("[data-close=mobilePass]");
  }
  await a.context().close();
  const p = await desk();
  await type(p, 16, "A-003");
  await type(p, 19, "A-001");
  await p.click("#rollHere");
  await snap(
    p,
    "guestB",
    "#doorGuests",
    { ...marks, maya: ".guestRow:nth-child(2)" },
    "#guestRows",
  );
  await save(p, "Desk-B");
  const select = p.waitForEvent("filechooser");
  await p.click("#mergeRoll");
  await (await select).setFiles(first);
  await p.waitForSelector("#rollReview[open]");
  const proposed = await p
    .locator(".visitPreview li:first-child time")
    .allTextContents();
  assert.deepEqual(proposed, ["09:16:00", "09:15:00", "09:15:00"]);
  await snap(p, "preview", "#rollReview", {
    row: ".visitPreview li:first-child",
    keep: ".visitPreview li:first-child .visitTimes div:last-child",
    action: "#acceptRoll",
  });
  await p.click("#acceptRoll");
  const times = await p.locator(".guestRow time").allTextContents();
  assert.deepEqual(times, ["09:19:00", "09:15:00", "09:17:00"]);
  await snap(
    p,
    "finalList",
    "#doorGuests",
    { counter: ".rollCount", kept: ".guestRow:nth-child(2) time" },
    "#guestRows",
  );
  await save(p, "Both");
  await p.context().close();
  const demo = await desk();
  await demo.setViewportSize({ width: 414, height: 890 });
  await demo.click("#tryTwoDesks");
  await demo.waitForSelector("#rollReview[open]");
  await poster(demo, "two-desks");
  await demo.click("#acceptRoll");
  assert.deepEqual(
    await demo.locator(".guestRow time").allTextContents(),
    times,
  );
  await demo.context().close();
  assert.deepEqual(errors, []);
  assert.deepEqual(contacts, []);
  console.log(
    lang,
    "Two separate offline workbooks and a one-click example produced the same three people and times.",
    Object.fromEntries(
      Object.entries(images).map(([id, { w, h }]) => [id, w + "×" + h]),
    ),
  );

  const steps = [
    [
      0,
      "2 + 2 <em>= 3?</em>",
      tr("Two check-in desks. No Wi-Fi.", "접수대 두 곳, 인터넷은 끊겼어요."),
      "question",
    ],
    [
      3,
      tr("Scan <em>one pass.</em>", "<em>패스 한 장</em>을 읽으면"),
      tr(
        "Maya arrives at desk A at 09:15.",
        "오전 9시 15분, 김하늘 님이 도착했어요.",
      ),
      "scan",
    ],
    [
      6.4,
      tr("Same pass. <em>Still one.</em>", "다시 읽어도 <em>한 명.</em>"),
      tr(
        "A second scan keeps the first time.",
        "두 번째 스캔에도 첫 시각이 남아요.",
      ),
      "again",
    ],
    [
      9.2,
      tr("Desk A <em>saves two.</em>", "접수대 A에서 <em>두 명.</em>"),
      tr(
        "Maya and Alex are in the first Excel file.",
        "김하늘 님과 이하늘 님의 기록을 저장해요.",
      ),
      "guestA",
    ],
    [
      12.2,
      tr("Desk B <em>also has two.</em>", "접수대 B에서도 <em>두 명.</em>"),
      tr(
        "Ari and Maya. Merge the file from desk A.",
        "최윤서 님과 김하늘 님. A의 파일을 합쳐요.",
      ),
      "guestB",
    ],
    [
      15.2,
      tr("Maya <em>visited both.</em>", "<em>김하늘 님</em>이 겹쳐요."),
      tr("Keep 09:15, her earlier check-in.", "먼저 도착한 9시 15분을 남겨요."),
      "preview",
    ],
    [
      18.8,
      tr(
        "4 check-ins. <em>3 guests.</em>",
        "기록은 네 건, <em>사람은 세 명.</em>",
      ),
      tr(
        "One list, with each guest counted once.",
        "엑셀 한 파일에 한 사람씩 남았어요.",
      ),
      "finalList",
    ],
    [21.5, "", "", "end"],
  ];
  const duration = 24;
  const stage = await b.newPage({
    viewport: { width: 600, height: 750 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
    offline: true,
  });
  const css = readFileSync("demo-arrivals.css", "utf8");
  const badge = '<div class="brand">' + logo + "OMNI</div>";
  const icon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3L21 21M2 8.5Q4 7 6.4 6M10 5Q16 4 22 8.5M5.25 12Q8 9.8 10 9.8M14.4 10Q17 10.6 18.75 12M8.5 15.6Q12 13 15.5 15.6M12 19H12.01"/></svg>';
  await stage.setContent(
    '<!doctype html><html lang="' +
      lang +
      '"><meta charset="utf-8"><style>' +
      fonts +
      css +
      "</style><body><main>" +
      '<div id="dots"></div><svg id="weave" width="600" height="750" fill="none" stroke="#218277" stroke-width=".85"></svg>' +
      "<header>" +
      badge +
      '<div class="offline">' +
      icon +
      tr("Offline demo", "오프라인 시연") +
      "</div></header>" +
      '<section><h1></h1><p></p></section><div id="canvas"></div><div id="hints"></div>' +
      '<div id="beam"></div><div id="pulse"></div><svg id="tip" viewBox="0 0 32 39"><path d="M3 3L3 30L10 24L16 36L22 33L16 21L26 20Z" stroke="white" stroke-width="2.3" stroke-linejoin="round" fill="#131932"/></svg>' +
      '<div id="end">' +
      badge +
      "<strong>" +
      tr("Try both desks in your browser.", "두 접수대를 직접 합쳐 보세요.") +
      '</strong><div class="link">nanjjang.github.io/OMNI/#twodesks</div></div>' +
      '<footer><strong>github.com/nanjjang/OMNI</strong><div class="rail"><i></i></div><span>' +
      tr("MIT license", "MIT 라이선스") +
      "</span></footer></main></body></html>",
  );
  await stage.evaluate(
    async ({ steps, duration, images, ko }) => {
      const $ = (sel) => document.querySelector(sel),
        styles = (e, props) => Object.assign(e.style, props),
        px = (n) => n + "px";
      const unit = (t) => Math.min(1, Math.max(0, t)),
        ease = (t) => 1 - (1 - unit(t)) ** 4,
        smooth = (t) => unit(t) ** 2 * (3 - 2 * unit(t));
      const tr = (en, kr) => (ko ? kr : en);
      const imgs = {};
      for (const [id, d] of Object.entries(images)) {
        const node = new Image();
        node.src = d.url;
        node.alt = "";
        imgs[id] = node;
        $("#canvas").append(node);
        if (id === "maya") {
          imgs.twin = node.cloneNode();
          $("#canvas").append(imgs.twin);
          images.twin = d;
        }
      }
      await Promise.all([...document.images].map((e) => e.decode()));
      const paths = Array.from({ length: 39 }, () => {
        const path = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        $("#weave").append(path);
        return path;
      });
      let scene = -1;
      window.seek = (time) => {
        const i = steps.findLastIndex(([start]) => time >= start);
        const [start, title, sub, id] = steps[i],
          t = time - start,
          left = (steps[i + 1]?.[0] ?? duration) - time;
        const enter = ease(t / 0.43),
          exit = id === "end" ? 1 : smooth(left / 0.21),
          op = exit * (id === "question" ? 1 : ease(t / 0.23));
        if (scene !== i) {
          scene = i;
          $("main").dataset.scene = id;
          $("h1").innerHTML = title;
          $("p").textContent = sub;
          $("#hints").replaceChildren();
          for (const n of Object.values(imgs)) n.style.visibility = "hidden";
        }
        $("#hints").replaceChildren();
        for (const sel of ["#pulse", "#tip", "#beam", "#end"])
          $(sel).style.opacity = 0;
        const drop = 16 * (1 - enter) - 8 * (1 - exit);
        styles($("section"), {
          opacity: op,
          transform: "translateY(" + px(id === "question" ? 0 : drop) + ")",
        });
        $("header").style.opacity = id === "end" ? 1 - enter : 1;
        $(".rail i").style.transform = "scaleX(" + unit(time / duration) + ")";
        paths.forEach((path, n) => {
          const m = n / 38,
            dy = Math.sin(time * 0.78 + m * 0.9) * 33;
          path.setAttribute(
            "d",
            "M-24 " +
              (330 + m * 205 + dy) +
              " C128 " +
              (266 + m * 400 - dy) +
              " 365 " +
              (848 - m * 398 + dy) +
              " 625 " +
              (411 + 178 * m - dy),
          );
        });
        function place(
          key,
          x,
          y,
          w,
          { angle = 0, opacity = op, scale = 1, cls = "", z = 1 } = {},
        ) {
          const item = imgs[key],
            data = images[key],
            r = w / data.w,
            h = data.h * r;
          item.className = cls;
          styles(item, {
            left: px(x - w / 2),
            top: px(y - h / 2),
            width: px(w),
            height: px(h + (cls === "list" ? 18 : 0)),
            zIndex: z,
            visibility: "visible",
            opacity,
            transform: "rotate(" + angle + "deg) scale(" + scale + ")",
          });
          const points = {};
          for (const [k, m] of Object.entries(data.points)) {
            points[k] = {
              x: x - w / 2 + m.x * r,
              y: y - h / 2 + m.y * r,
              w: m.w * r,
              h: m.h * r,
            };
          }
          return points;
        }
        function hint(r, a, color = "#0fa984", pad = 4) {
          const e = document.createElement("div");
          e.className = "hint";
          $("#hints").append(e);
          styles(e, {
            left: px(r.x - pad),
            top: px(r.y - pad),
            width: px(r.w + pad * 2),
            height: px(r.h + pad * 2),
            opacity: op * ease((t - a) / 0.28),
            borderColor: color,
            zIndex: 5,
          });
        }
        function tag(x, y, label, a) {
          const e = document.createElement("div");
          e.className = "tag";
          e.innerHTML = label;
          $("#hints").append(e);
          const u = ease((t - a) / 0.32);
          styles(e, {
            left: px(x),
            top: px(y + 12 * (1 - u)),
            opacity: op * u,
            zIndex: 6,
            transform: "translateX(-50%)",
          });
        }
        function click(r, at) {
          const lead = smooth((t - at + 0.53) / 0.53),
            d = t - at,
            u = ease(d / 0.5),
            x = r.x + r.w * 0.76 + 45 * (1 - lead),
            y = r.y + r.h * 0.58 + 47 * (1 - lead);
          styles($("#tip"), {
            left: px(x - 3),
            top: px(y - 3),
            opacity: op * lead * (1 - smooth((d - 0.26) / 0.34)),
            zIndex: 9,
            transform:
              "scale(" +
              (1 - Math.sin(Math.PI * unit((d + 0.08) / 0.22)) * 0.2) +
              ")",
          });
          styles($("#pulse"), {
            left: px(x - 33),
            top: px(y - 33),
            opacity: d >= 0 ? op * (1 - u) : 0,
            zIndex: 8,
            transform: "scale(" + (0.15 + 1.12 * u) + ")",
          });
        }

        if (id === "question") {
          function card(key, x, y, deg, at, z) {
            const u = ease((t - at) / 0.61),
              start = z === 1 ? 1 : 0.87;
            const kick = Math.max(0, t - at);
            place(
              key,
              x + (1 - u) * (z === 1 ? 32 : -28),
              y + 16 * (1 - u) + 4 * Math.sin(kick * 2.4) + 12 * (1 - exit),
              149,
              {
                angle: deg + Math.sin(kick * 2.5) * (x < 300 ? 1.3 : -1.3),
                opacity: op * (start + (1 - start) * u),
                scale: 0.93 + 0.07 * u,
                cls: "stub",
                z,
              },
            );
          }
          card("alex", 122, 406, -13, 0, 1);
          card("ari", 403, 402, -8, 0.18, 1);
          card("maya", 197, 451, 8, 0.69, 2);
          card("twin", 474, 448, 14, 0.99, 2);
          tag(163, 605, tr("Desk A · <i>2</i>", "접수대 A · <i>2명</i>"), 1.47);
          tag(439, 605, tr("Desk B · <i>2</i>", "접수대 B · <i>2명</i>"), 1.96);
        }
        if (id === "scan" || id === "again") {
          const again = id === "again",
            at = again ? 0.56 : 1;
          const u = ease((t - at - 0.19) / 0.34);
          const s = place("scan", 300, 403 + drop - 21 * u, 407);
          click(s.hit, at);
          const m = s.pass,
            q = unit((t - at) / 0.55);
          styles($("#beam"), {
            left: px(m.x - 16),
            top: px(m.y + q * m.h),
            width: px(m.w + 32),
            opacity: op * Math.sin(Math.PI * q),
            zIndex: 7,
          });
          place(
            again ? "again" : "first",
            300,
            612 + 20 * (1 - u) + drop,
            448,
            { opacity: op * u, z: 3 },
          );
        }
        if (id === "guestA" || id === "guestB") {
          const a = id === "guestA";
          const g = place(id, 300, 401 + drop, 546, { cls: "list" });
          const acts = place("actions", 300, 627 + drop, 446, {
            cls: "actions",
          });
          hint(g.maya, 0.51, "#179b89", 3);
          click(a ? acts.download : acts.merge, 1.94);
        }
        if (id === "preview") {
          const box = place(id, 300, 443 + drop, 541);
          hint(box.row, 0.38, "#0d9885", 3);
          hint(box.keep, 1.1, "#087567", 2);
          click(box.action, 2.6);
        }
        if (id === "finalList") {
          const box = place(id, 300, 410 + drop, 548, { cls: "list" });
          hint(box.counter, 0.26, "#10a18c", 6);
          hint(box.kept, 0.76, "#0d9885", 5);
          tag(
            300,
            629,
            tr("2 + 2 = <i>3 people</i>", "두 명 + 두 명 = <i>세 명</i>"),
            1.03,
          );
        }
        if (id === "end") {
          const a = ease(t / 0.6);
          for (const [j, key] of ["ari", "alex", "maya"].entries()) {
            const dir = [-1, 1, 0][j],
              u = ease((t - j * 0.09) / 0.5);
            place(
              key,
              300 + dir * 121 * u,
              255 + 34 * (1 - u) + (dir ? 11 : -16),
              j === 2 ? 173 : 151,
              {
                cls: "stub",
                angle: dir * 13 * a,
                scale: 0.94 + 0.06 * u,
                opacity: u,
                z: j + 1,
              },
            );
          }
          styles($("#end"), {
            opacity: enter,
            transform: "translateY(" + px(drop) + ")",
          });
        }
      };
    },
    { steps, duration, images, ko },
  );
  await stage.evaluate(() => document.fonts.ready);
  for (const [i, [start]] of steps.entries()) {
    const t = start + [2.5, 2.16, 1.84, 1.9, 1.87, 2.5, 2.07, 1.5][i];
    await stage.evaluate((t) => window.seek(t), t);
    await stage.evaluate(() => document.fonts.ready);
    const faults = await stage.evaluate(() => {
      const narrow = [...document.querySelectorAll("h1,p,.link,#end strong")]
        .filter(
          (e) =>
            e.scrollWidth > e.clientWidth + 2 ||
            e.getBoundingClientRect().width > 568 ||
            (e.tagName === "H1" &&
              e.clientHeight >
                parseFloat(getComputedStyle(e).fontSize) * 1.5) ||
            (e.tagName === "P" && e.clientHeight > 37),
        )
        .map((e) => e.textContent);
      return narrow;
    });
    assert.deepEqual(faults, []);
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
    for (let frame = 0; frame < duration * fps; frame++) {
      await stage.evaluate((t) => window.seek(t), frame / fps);
      if (!movie.stdin.write(await stage.screenshot()))
        await once(movie.stdin, "drain");
    }
    movie.stdin.end();
    assert.equal((await closed)[0], 0);
  }
} finally {
  await b.close();
}
