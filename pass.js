import { encode } from "uqr";
import { project } from "./engine.js";
import { tr } from "./locale.js";
import { jobMessage } from "./job.js";

const $ = (id) => document.getElementById(id);
const palette = {
  jade: ["#072a30", "#006b60", "#5cf9c7", "#ddff87"],
  indigo: ["#15163f", "#4734b4", "#b4aeff", "#c7f6ff"],
  coral: ["#401324", "#aa2447", "#ff9397", "#ffe989"],
  ink: ["#10131d", "#313c50", "#bae1f9", "#fff"],
};
const sans = 'manrope,"Malgun Gothic",system-ui,sans-serif';
const mono = 'jetbrains-mono,"Malgun Gothic",monospace';
const fail = () => {
  throw Error(
    tr(
      "Shorten the text or use a printed label. The pass would cut off a field.",
      "패스에 글이 다 들어가지 않아요. 내용을 줄이거나 인쇄용 라벨을 사용하세요.",
    ),
  );
};
const clean = (s) => s.replace(/\s+/gu, " ").trim();

// The print layout owns the four slots, so the PNG cannot pick up arbitrary
// fields or private input columns. No DOM snapshot, scripts or remote fonts.
function passData(layout, table, columns, index) {
  const { keys, rows } = project(
    { keys: table.keys, rows: [table.rows[index]] },
    columns,
    index,
  );
  const value = (key) =>
    layout[key] == null ? "" : rows[0][keys.indexOf(layout[key])];
  const data = {
    heading: layout.heading,
    title: value("headline"),
    detail: value("detail"),
    code: value("code"),
    qr: value("qr"),
    color: layout.color,
  };
  if (!data.title.trim() || !data.qr.trim() || data.qr.length > 256)
    throw Error(
      tr(
        "Choose a headline and a short QR value.",
        "제목과 짧은 QR 값을 지정하세요.",
      ),
    );
  if (
    [data.title, data.detail, data.code].some(
      (s) => s.length > 512 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s),
    )
  )
    fail();
  return data;
}
function line(
  g,
  text,
  x,
  base,
  width,
  weight,
  large,
  small,
  family,
  align = "left",
  tracking = 0,
) {
  if (!text) return;
  if ("letterSpacing" in g) g.letterSpacing = tracking + "px";
  for (let size = large; size >= small; size--) {
    g.font = weight + " " + size + "px " + family;
    if (g.measureText(text).width <= width) {
      g.textAlign = align;
      g.fillText(text, x, base);
      if ("letterSpacing" in g) g.letterSpacing = "0px";
      return;
    }
  }
  fail();
}
function title(g, text) {
  // Prefer a single prominent line. At a natural word break use both lines
  // instead of shrinking a long name to the size of its subtitle.
  for (let size = 58; size >= 34; size--) {
    g.font = "810 " + size + "px " + sans;
    if (g.measureText(text).width <= 464) {
      line(g, text, 36, 249, 466, 810, size, 30, sans, "left", -1);
      return;
    }
  }
  const spaces = [...text.matchAll(/\s+/g)].map((m) => m.index);
  const points = spaces.length
    ? spaces
    : typeof Intl.Segmenter === "function"
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
            text,
          ),
          (p) => p.index,
        ).slice(1)
      : [...text.matchAll(/./gu)].slice(1).map((m) => m.index);
  if (!points.length) fail();
  g.font = "810 40px " + sans;
  let cut = 0,
    best = Infinity;
  for (const point of points) {
    const width = Math.max(
      g.measureText(text.slice(0, point)).width,
      g.measureText(text.slice(point).trimStart()).width,
    );
    if (width < best) {
      best = width;
      cut = point;
    }
  }
  const size = Math.min(40, Math.floor((40 * 463) / best));
  if (size < 20) fail();
  line(g, text.slice(0, cut), 36, 246 - size * 1.19, 466, 810, size, 20, sans);
  line(g, text.slice(cut).trim(), 36, 246, 466, 810, size, 20, sans);
}
function weave(g, colors) {
  const [base, mid, bright, gold] = colors;
  g.fillStyle = base;
  g.fillRect(0, 0, 540, 330);
  const glow = g.createRadialGradient(388, 24, 0, 388, 24, 303);
  glow.addColorStop(0, mid);
  glow.addColorStop(1, base);
  g.fillStyle = glow;
  g.fillRect(0, 0, 540, 292);
  g.save();
  g.beginPath();
  g.rect(0, 0, 540, 330);
  g.clip();
  g.globalAlpha = 0.22;
  g.fillStyle = "#fff";
  for (let x = 5; x < 540; x += 9)
    for (let y = 5; y < 168; y += 9) g.fillRect(x, y, 0.75, 0.75);
  const thread = g.createLinearGradient(0, 130, 540, 140);
  thread.addColorStop(0, mid);
  thread.addColorStop(0.19, bright);
  thread.addColorStop(0.45, "#fff");
  thread.addColorStop(0.65, bright);
  thread.addColorStop(0.95, gold);
  g.strokeStyle = thread;
  for (let i = 0; i < 35; i++) {
    const u = i / 34;
    g.globalAlpha = 0.29 + 0.63 * Math.pow(u, 2);
    g.lineWidth = 0.65 + u * 0.75;
    g.beginPath();
    g.moveTo(-12, 132 - 66 * u);
    g.bezierCurveTo(87, 155 - 65 * u, 158, 47 + 112 * u, 265, 119 + 8 * u);
    g.bezierCurveTo(361, 183 - 88 * u, 448, 33 + 140 * u, 555, 6 + 85 * u);
    g.stroke();
  }
  g.restore();
  // Four-point punch mark.
  g.save();
  g.translate(46, 39);
  g.fillStyle = gold;
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -12);
    g.quadraticCurveTo(0, 0, 12, 0);
    g.lineTo(0, 0);
    g.fill();
  }
  g.restore();
}
export function drawPass(canvas, data) {
  const { heading, title: headline, detail, code, qr, color } = data;
  const colors = palette[color];
  canvas.width = 1080;
  canvas.height = 1560;
  const g = canvas.getContext("2d", { alpha: false });
  g.scale(2, 2);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 540, 780);
  weave(g, colors);
  g.fillStyle = "#fff";
  line(g, clean(heading), 70, 46, 365, 730, 18, 11, sans, "left", 1.1);
  title(g, clean(headline));
  g.fillStyle = colors[2];
  line(g, clean(detail), 37, 289, 466, 640, 22, 14, sans, "left", 0.2);
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(0, 330, 13, 0, Math.PI * 2);
  g.arc(540, 330, 13, 0, Math.PI * 2);
  g.fill();
  // Integer-sized solid modules with a four-module quiet zone, even on
  // devices with a fractional CSS pixel ratio.
  let matrix;
  try {
    matrix = encode(qr, { border: 4, ecc: "M", maxVersion: 8 });
  } catch {
    throw Error(
      tr("Choose a shorter QR value.", "QR에 더 짧은 값을 넣어 주세요."),
    );
  }
  g.resetTransform();
  const step = Math.floor((code ? 638 : 696) / matrix.size);
  const x = Math.floor((1080 - step * matrix.size) / 2),
    y = Math.floor((code ? 1030 : 1108) - (step * matrix.size) / 2);
  g.fillStyle = "#090e19";
  matrix.data.forEach((row, j) =>
    row.forEach((v, i) => {
      if (v) g.fillRect(x + i * step, y + j * step, step, step);
    }),
  );
  g.scale(2, 2);
  g.fillStyle = colors[0];
  if (code) {
    g.beginPath();
    g.setLineDash([4, 5]);
    g.strokeStyle = "#b7c1ca";
    g.lineWidth = 1.2;
    g.moveTo(36, 694);
    g.lineTo(504, 694);
    g.stroke();
    line(g, clean(code), 270, 747, 452, 690, 32, 14, mono, "center", 0.4);
  }
  for (const left of [true, false]) {
    g.fillStyle = colors[1];
    const x = left ? 36 : 483,
      y = 368;
    g.fillRect(x, y, 21, 2);
    g.fillRect(x + (left ? 0 : 19), y, 2, 21);
    g.fillRect(x, code ? 660 : 742, 21, 2);
    g.fillRect(x + (left ? 0 : 19), code ? 641 : 723, 2, 21);
  }
}

export function passViewer(download) {
  const modal = $("mobilePass"),
    img = $("passImage");
  let generation = 0,
    picture;
  const clear = () => {
    img.hidden = true;
    img.removeAttribute("src");
    img.alt = "";

    $("passValue").textContent = "";
    $("passMeta").hidden = true;
    $("savePass").disabled = true;
    picture = null;
  };
  modal.addEventListener("close", () => {
    if (!modal.open) {
      generation++;
      clear();
    }
  });
  $("savePass").onclick = () => {
    if (!picture) return;
    const data = atob(picture.slice(picture.indexOf(",") + 1));
    const bytes = Uint8Array.from(data, (c) => c.charCodeAt(0));
    download(new Blob([bytes], { type: "image/png" }), "OMNI-pass.png");
  };
  return async function show(layout, table, columns, index) {
    const revision = ++generation;
    clear();
    $("passIssue").textContent = "";
    modal.showModal();
    modal.scrollTop = 0;
    try {
      const data = passData(layout, table, columns, index);
      await document.fonts.ready;
      if (generation !== revision || !modal.open) return;
      const canvas = document.createElement("canvas");
      drawPass(canvas, data);
      // Encode once. Canvas toBlob may be deferred to an idle task and a
      // background tab can spend seconds waiting for one. Save the exact
      // PNG already shown on screen instead of encoding a second time.
      const url = canvas.toDataURL("image/png");
      if (!url.startsWith("data:image/png;base64,"))
        throw Error(tr("Could not prepare the PNG.", "PNG를 만들 수 없어요."));
      img.alt = [data.heading, data.title, data.detail, data.code]
        .filter(Boolean)
        .join(" · ");
      img.src = url;
      picture = url;

      $("passValue").textContent = data.qr;
      $("passMeta").hidden = false;
      img.hidden = false;
      $("savePass").disabled = false;
    } catch (e) {
      if (generation === revision && modal.open) {
        clear();
        $("passIssue").textContent = jobMessage(e);
      }
    }
  };
}
