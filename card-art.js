// Render the logo from the same vectors as the application header. Every QR
// module spans a whole number of pixels, even for a longer recipe.
function brand(ctx) {
  ctx.save();
  ctx.translate(79, 61);
  ctx.scale(1.75, 1.75);
  for (const path of document.querySelectorAll(".brand svg path")) {
    ctx.fillStyle = path.getAttribute("fill");
    ctx.fill(new Path2D(path.getAttribute("d")));
  }
  ctx.restore();
}
function ribbons(ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 1200, 355);
  ctx.clip();
  const color = ctx.createLinearGradient(565, 0, 1200, 160);
  color.addColorStop(0, "#6764fd00");
  color.addColorStop(0.42, "#706eff8a");
  color.addColorStop(0.78, "#396afcd2");
  color.addColorStop(1, "#13b899cc");
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    ctx.moveTo(563, 55 + 5 * i);
    ctx.bezierCurveTo(729, -123 + 11 * i, 817, 258 - 9 * i, 945, 97);
    ctx.bezierCurveTo(
      1053,
      -48 + 10 * i,
      1137,
      -72 + 10 * i,
      1253,
      157 - 8 * i,
    );
    ctx.stroke();
  }
  ctx.restore();
}
function nameLines(ctx, title) {
  const chars = Array.from(title);
  for (let size = 84; size >= 26; size -= 2) {
    ctx.font = "800 " + size + "px manrope,'Malgun Gothic',sans-serif";
    const width = ctx.measureText(title).width;
    if (width <= 1040) {
      ctx.fillText(title, 78, 274);
      return;
    }
    if (size > 60 || width > 2080) continue;
    let at = Math.ceil(chars.length / 2);
    const split = chars.findIndex(
      (c, i) => i >= at - 4 && i < at + 6 && c === " ",
    );
    if (split > 0) at = split;
    const a = chars.slice(0, at).join(""),
      b = chars.slice(at).join("").trimStart();
    if (ctx.measureText(a).width > 1040 || ctx.measureText(b).width > 1040)
      continue;
    ctx.fillText(a, 78, 219);
    ctx.fillText(b, 78, 219 + size * 1.22);
    return;
  }
  ctx.fillText(title, 78, 270, 1040);
}
export function renderCard(canvas, tool, { size, data }) {
  canvas.width = 1200;
  canvas.height = 1540;
  const ctx = canvas.getContext("2d", { alpha: false });
  const bg = ctx.createLinearGradient(0, 0, 990, 380);
  bg.addColorStop(0, "#f6f8ff");
  bg.addColorStop(0.62, "#e2e7ff");
  bg.addColorStop(1, "#ddf8f6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 1540);
  ribbons(ctx);
  brand(ctx);
  ctx.fillStyle = "#151a39";
  ctx.font = "850 49px manrope,sans-serif";
  ctx.fillText("OMNI", 168, 116);
  ctx.fillStyle = "#4a49c7";
  ctx.font = "600 30px jetbrains-mono,monospace";
  ctx.fillText(" / TOOL CARD", 315, 110);
  ctx.fillStyle = "#111c3c";
  nameLines(ctx, tool.title);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 346, 1200, 1070);
  const step = Math.floor(1050 / size);
  const x = (1200 - size * step) >> 1,
    y = 346 + ((1070 - size * step) >> 1);
  ctx.fillStyle = "#101633";
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      if (data[i][j]) ctx.fillRect(x + j * step, y + i * step, step, step);
    }
  ctx.fillStyle = "#151a39";
  ctx.fillRect(0, 1416, 1200, 124);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 36px jetbrains-mono,monospace";
  ctx.fillText("nanjjang.github.io/OMNI/", 74, 1491);
  ctx.fillStyle = "#78f1d2";
  ctx.textAlign = "right";
  ctx.fillText(
    (tool.layout ? "QR  /  " : "") + tool.format.toUpperCase(),
    1120,
    1491,
  );
}
