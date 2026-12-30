// Draw only the editorial overlays. Field positions and pointer targets
// come from the downloaded guest page and the real workbook reimport.
export function composeHandoff({ ko, steps, qr, address }) {
  const {
    ctx,
    brand,
    images,
    tr,
    unit,
    ease,
    smooth,
    mix,
    ink,
    blue,
    green,
    text,
    box,
    point,
    shot,
    trace,
    cursor,
  } = window.movieTools;
  const paper = "#f3f4fc",
    midnight = "#10152e",
    aqua = "#70f3d8",
    low = "#a9afff",
    cream = "#fff1cd",
    amber = "#ffbd63";
  const center = { align: "center" };
  const label = { ...center, weight: 740, spacing: -0.23 };
  const code = { ...center, mono: true };
  function stroke(path, color, width, dash = []) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke(new Path2D(path));
    ctx.restore();
  }
  function node(x, y, w, h, fill, detail, desc, number, fg, zoom) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(zoom, zoom);
    box(-w / 2, -h / 2, w, h, 20, fill);
    text(desc, 0, -h / 2 + 33, 17, detail, { ...label, limit: w - 18 });
    text(number, 0, h / 2 - 18, 63, fg, code);
    ctx.restore();
  }
  function line(path, color, width, t, start, end) {
    const v = unit((t - start) / (end - start)),
      f = ease(v);
    stroke(path, "#434d72", 1.4, [2, 6]);
    if (!v) return;
    stroke(path, color, width, [f * 425, 1500]);
  }
  function backdrop(time, night) {
    ctx.fillStyle = night ? midnight : paper;
    ctx.fillRect(0, 0, 600, 750);
    ctx.save();
    ctx.globalAlpha = night ? 0.38 : 0.55;
    const shift = (time * 3.8) % 32;
    for (let y = 268; y <= 631; y += 32)
      for (let x = -8 + shift; x < 600; x += 32)
        point(x, y, 1.15, night ? "#5a679c" : "#a1acda");
    ctx.restore();
  }
  // A clipped detail preserves a legible scale for narrow screens.
  function crop(name, top, bottom, width, cy) {
    const image = images[name],
      scale = width / image.w,
      h = (bottom - top) * scale,
      x = (600 - width) / 2,
      y = cy - h / 2;
    if (top < 0 || bottom > image.h || y < 192 || y + h > 656)
      throw Error("Check crop on " + name + " at " + y + " / " + (y + h));
    ctx.save();
    ctx.shadowColor = "#11194e25";
    ctx.shadowOffsetY = 16;
    ctx.shadowBlur = 46;
    box(x, y, width, h, 16, "#fff");
    ctx.restore();
    ctx.save();
    box(x, y, width, h, 16);
    ctx.clip();
    const bitmap = image.bitmap;
    ctx.drawImage(
      bitmap,
      0,
      (top * bitmap.height) / image.h,
      bitmap.width,
      ((bottom - top) * bitmap.height) / image.h,
      x,
      y,
      width,
      h,
    );
    ctx.restore();
    return (key) => {
      const rect = image.anchors[key];
      return {
        x: x + rect.x * scale,
        y: y + (rect.y - top) * scale,
        w: rect.w * scale,
        h: rect.h * scale,
      };
    };
  }
  function tap(rect, t, fx = 0.7, fy = 0.5) {
    const q = ease((t + 0.6) / 0.6);
    if (!q) return;
    ctx.save();
    ctx.globalAlpha = unit((t + 0.6) * 5) * (1 - unit((t - 0.65) * 3.5));
    cursor(
      rect.x + rect.w * fx + 50 * (1 - q),
      rect.y + rect.h * fy + 32 * (1 - q),
      t,
    );
    ctx.restore();
  }
  function intro(t) {
    ctx.save();
    const s = 0.96 + 0.04 * ease(t / 0.77);
    ctx.translate(300, 439);
    ctx.scale(s, s);
    ctx.translate(-300, -439);
    line("M170 441H210C304 441 238 327 344 327H378", aqua, 5, t, 0.22, 0.96);
    line("M170 441H210C304 441 238 555 344 555H378", amber, 5, t, 0.86, 1.69);
    point(208, 441, 6, "white");
    node(
      120,
      441,
      152,
      129,
      "#292f51",
      "#d2d8f6",
      tr("Sent", "보낸 수량"),
      "5",
      "white",
      1,
    );
    node(
      453,
      327,
      184,
      136,
      "#aafae9",
      "#14594b",
      tr("Your file", "내 파일"),
      "6",
      "#073e37",
      0.95 + 0.05 * ease((t - 0.5) / 0.3),
    );
    node(
      453,
      555,
      184,
      136,
      cream,
      "#8d501c",
      tr("Their reply", "상대의 답장"),
      "8",
      "#803b11",
      0.95 + 0.05 * ease((t - 1.15) / 0.3),
    );
    ctx.restore();
  }
  function guest(t) {
    const name = t < 1.03 ? "form" : t < 2.42 ? "quantity" : "edited";
    const which = shot(name, 92, 214, 416, 16);
    const unitField = which("units"),
      deskField = which("desk");
    trace(unitField, 1 - smooth((t - 1.49) / 0.42));
    trace(deskField, smooth((t - 1.33) / 0.42), t < 2.42 ? blue : green);
    tap(unitField, t - 1.03, 0.23);
    tap(deskField, t - 2.42, 0.25);
  }
  function envelope(t) {
    const coords = crop(
      "reply",
      0,
      images.reply.h,
      416 + 7 * smooth(t / 3),
      425,
    );
    const btn = coords("save");
    trace(btn, ease((t - 1.54) / 0.54), blue, -4);
    tap(btn, t - 2.61, 0.74);
  }
  function decide(t) {
    const choice = t >= 1.96;
    const name = choice ? "picked" : "conflicts";
    const where = crop(name, 287, images[name].h, 496, 425);
    const rect = where("conflict");
    trace(rect, 1 - smooth((t - 1.31) / 0.58), "#cb7305", 0);
    tap(where("bulk"), t - 1.96, 0.57);
    if (choice) {
      const desk = where("desk");
      ctx.save();
      ctx.globalAlpha = (1 - smooth((t - 2.64) / 0.5)) * 0.31;
      point(desk.x + desk.w / 2, desk.y + desk.h / 2, 21, blue);
      ctx.restore();
      tap(where("apply"), t - 3.4, 0.62);
    }
  }
  function preview(t) {
    const coords = crop(
      "desk",
      48,
      images.desk.h - 6,
      529 + 11 * smooth(t / 2.8),
      425,
    );
    trace(coords("value"), 1 - smooth((t - 1.05) / 0.63), blue, -4);
    trace(coords("links"), smooth((t - 0.82) / 0.74), green, -1);
  }
  function consent(t) {
    const y = 211;
    const w = 374;
    const z = shot("options", 300 - w / 2, y, w, 16);
    trace(z("mode"), 1 - smooth((t - 0.44) / 0.45));
    trace(z("checked"), smooth((t - 0.6) / 0.6), green, -5);
  }
  function result(t) {
    const anchor = shot("saved", 20, 298, 560, 14),
      qty = anchor("qty"),
      desk = anchor("desk");
    text("Dispatch-reviewed.xlsx", 300, 257, 22, ink, code);
    for (const [i, a] of [qty, desk].entries()) {
      const p = ease((t - 0.28 - i * 0.54) / 0.45),
        x = a.x + a.w / 2,
        y = a.y + a.h;
      const tx = i ? 427 : 177,
        ty = 532;
      trace(a, p, i ? green : blue, 0);
      ctx.save();
      ctx.globalAlpha = p;
      stroke(
        "M" +
          x +
          " " +
          y +
          " V492 Q" +
          x +
          " 508 " +
          (x - 14) +
          " 508 H" +
          (tx + 16) +
          " Q" +
          tx +
          " 508 " +
          tx +
          " " +
          (ty - 5) +
          " V" +
          ty,
        i ? green : blue,
        2,
      );
      point(x, y, 4, i ? green : blue);
      box(tx - 107, ty, 214, 91, 16, i ? "#ccf5ed" : "#e0dfff");
      text(
        i ? "F11   B3" : "D11    6",
        tx,
        ty + 57,
        29,
        i ? green : blue,
        code,
      );
      ctx.restore();
    }
  }
  function end() {
    const size = qr.length * 7,
      ox = (600 - size) / 2,
      oy = 240;
    box(ox - 6, oy - 6, size + 12, size + 12, 19, "#fff");
    ctx.fillStyle = "#080f25";
    qr.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) ctx.fillRect(ox + x * 7, oy + y * 7, 7, 7);
      }),
    );
    text(address, 300, 557, 23, aqua, { ...code, limit: 540 });
    text("github.com/nanjjang/OMNI", 300, 601, 19, "#d5d8fa", code);
  }
  window.render = (t) => {
    const i = steps.findLastIndex(([start]) => start <= t);
    const [start, first, second, caption] = steps[i],
      dt = t - start,
      night = i === 0 || i === 4 || i === 7;
    const fg = night ? "#fff" : ink,
      accent = night ? aqua : blue;
    const entry = i === 0 ? 1 : ease(dt / 0.36);
    backdrop(t, night);
    ctx.drawImage(brand, 34, 25, 35, 35);
    text("OMNI", 76, 52, 24, fg, { weight: 840 });
    text(
      tr("ORDER ", "주문 ") + "0460",
      565,
      50,
      17,
      night ? "#c3c9ef" : "#4e587a",
      { mono: true, align: "right" },
    );
    ctx.save();
    ctx.translate(0, 14 * (1 - entry));
    ctx.globalAlpha = 0.57 + 0.43 * entry;
    const middle = i === 7;
    const title = {
      align: middle ? "center" : "left",
      weight: 820,
      limit: 540,
    };
    text(first, middle ? 300 : 30, 125, ko ? 50 : 53, fg, title);
    text(second, middle ? 300 : 30, 184, ko ? 50 : 53, accent, title);
    ctx.restore();
    ctx.save();
    ctx.translate(0, 17 * (1 - entry));
    ctx.globalAlpha = 0.63 + 0.37 * entry;
    [intro, guest, envelope, decide, preview, consent, result, end][i](dt);
    ctx.restore();
    text(caption, 300, 689, ko ? 20 : 19, night ? "#dae1ff" : "#374363", {
      ...label,
      limit: 555,
    });
    const len = 532 / 30;
    for (const [j, [at]] of steps.entries()) {
      const next = steps[j + 1]?.[0] || 30;
      const w = (next - at) * len - 4;
      box(36 + at * len, 719, w, 4, 2, night ? "#333d64" : "#d3d9ec");
      if (t > at)
        box(36 + at * len, 719, w * unit((t - at) / (next - at)), 4, 2, accent);
    }
  };
}
