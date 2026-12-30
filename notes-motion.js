// Deterministic compositor for the two note walkthroughs. All of the
// interface imagery and click targets are captured by demo-notes.js.
export function composeNotes({ ko, steps }) {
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
    dark,
    text,
    box,
    point,
    shot,
    trace,
    cursor,
  } = window.movieTools;
  function wave(time, night, fin) {
    const gradient = ctx.createLinearGradient(50, 0, 570, 0);
    gradient.addColorStop(0, night ? "#68edd8" : "#28c6bb");
    gradient.addColorStop(0.57, night ? "#746dfb" : "#544afb");
    gradient.addColorStop(1, night ? "#bcadff" : "#978dff");
    ctx.save();
    ctx.globalAlpha = fin ? 0.94 : night ? 0.47 : 0.34;
    ctx.strokeStyle = gradient;
    ctx.lineWidth = fin ? 1.45 : 1.05;
    const mid = fin ? 408 : 476;
    for (let n = 0; n < 40; n++) {
      const a = n / 39,
        s = 2 * a - 1,
        q = time * 0.92 + a * 0.85;
      ctx.beginPath();
      ctx.moveTo(-55, mid + s * 129 + Math.sin(q) * 29);
      ctx.bezierCurveTo(
        76,
        mid - 214 * s,
        124,
        mid - 181 * Math.cos(q) + 112 * s,
        288,
        mid + 18 * Math.sin(q),
      );
      ctx.bezierCurveTo(
        447,
        mid + 192 * s + Math.sin(q) * 93,
        522,
        mid - 152 * s - 120,
        652,
        mid + 102 * s - 61 * Math.cos(q),
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  function progress(t, index, night) {
    ctx.drawImage(brand, 32, 27, 36, 36);
    text("OMNI", 76, 54, 25, night ? "#fff" : ink, { weight: 850 });
    const caption = tr("Workshop notes", "워크숍 메모");
    text(caption, 565, 52, 16, night ? "#e5e7ff" : "#535f7a", {
      align: "right",
      weight: 690,
      spacing: -0.3,
    });
    const right = night ? "#b8b7f9" : "#59678b";
    if (index !== steps.length - 1) {
      text(
        "nanjjang.github.io/OMNI/#paste",
        35,
        700,
        17,
        night ? "#e7eaff" : "#333e66",
        { mono: true },
      );
      text(
        "0" + (index + 1) + " / 0" + (steps.length - 1),
        565,
        700,
        15,
        right,
        { mono: true, align: "right" },
      );
    }
    box(35, 720, 530, 4, 2, night ? "#333d67" : "#d6dafa");
    box(35, 720, 530 * unit(t / 27.92), 4, 2, night ? "#84f3de" : blue);
  }
  window.render = (t) => {
    const index = steps.findLastIndex((step) => t >= step[0]);
    const [begin, one, two, caption] = steps[index];
    const dt = t - begin;
    const fin = index === steps.length - 1;
    const night = fin || index === 2 || index === 4;
    const first = night ? "#fff" : ink;
    const accent = night ? "#83eed6" : blue;
    const small = night ? "#cbd2ed" : "#475677";
    const enter = index === 0 ? 1 : ease(dt / 0.39);
    ctx.fillStyle = night ? "#131934" : "#f4f5ff";
    ctx.fillRect(0, 0, 600, 750);
    wave(t, night, fin);
    progress(t, index, night);
    ctx.save();
    ctx.translate(0, (1 - enter) * 18);
    ctx.globalAlpha = index === 0 ? 1 : 0.45 + 0.55 * enter;
    if (!fin) {
      text(one, 32, 143, ko ? 56 : 54, first, { limit: 530, weight: 830 });
      text(two, 32, 208, ko ? 56 : 54, accent, { limit: 530, weight: 830 });
    }
    ctx.restore();
    ctx.save();
    ctx.translate(0, 16 * (1 - enter));
    ctx.globalAlpha = 0.58 + 0.42 * enter;
    switch (index) {
      case 0: {
        const anchors = shot("before", 32, 276, 536);
        const a = anchors("old"),
          b = anchors("change");
        trace(a, 0.87, "#67769c");
        trace(b, 0.96, blue);
        const at = smooth((dt - 0.43) / 0.91);
        cursor(
          mix(a.x + a.w * 0.73, b.x + b.w * 0.86, at),
          mix(a.y + 17, b.y + 29, at),
        );
        const label = tr("Keep 09:00", "09:00 유지");
        const label2 = tr("Move 09:45", "09:45 변경");
        box(53, 513, 230, 65, 17, "#fff", "#cbd0eb");
        box(302, 513, 241, 65, 17, blue);
        text(label, 168, 555, 23, ink, { align: "center", limit: 203 });
        text(label2, 422, 555, 23, "#fff", { align: "center", limit: 216 });
        break;
      }
      case 1: {
        const w = 457,
          x = (600 - w) / 2,
          y = 242;
        shot("note", x, y, w);
        for (const [i, line] of [2, 5, 11].entries()) {
          const active = ease((dt - i * 0.56 - 0.05) / 0.34);
          const py = y + ((16 + line * 21.23 + 10) * w) / images.note.w;
          point(x - 15, py, 5 * active, blue);
          box(
            x + 10,
            py - 12,
            active * (i === 2 && !ko ? 202 : ko ? 144 : 167),
            23,
            5,
            "#5749ea18",
          );
        }
        break;
      }
      case 2: {
        const anchors = shot("before", 32, 253, 536);
        const a = anchors("change");
        const h = 527;
        const x = a.x + a.w * 0.94,
          y = a.y + a.h;
        ctx.beginPath();
        ctx.moveTo(x, y + 2);
        ctx.bezierCurveTo(x, y + 152, 180, h - 81, 180, h);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#6aeace";
        ctx.stroke();
        shot("origin", 32, h, 536, 13);
        point(x, y + 2, 4, "#78f4dd");
        point(180, h, 4, "#78f4dd");
        const move = smooth((dt - 0.35) / 1.09);
        trace(a, 1, "#4743e5");
        cursor(
          mix(515, x - 19, move),
          mix(492, a.y + a.h * 0.6, move),
          dt - 3.1,
        );
        break;
      }
      case 3: {
        const key =
          dt < 0.93
            ? "start"
            : "type" + Math.min(3, Math.floor((dt - 0.93) / 0.19));
        const a = shot(key, 48, 244, 504, 18);
        const i = a("input"),
          go = a("apply");
        const move = smooth((dt - 2.05) / 0.77);
        cursor(
          mix(i.x + i.w * 0.52, go.x + go.w * 0.88, move),
          mix(i.y + i.h * 0.75, go.y + go.h * 0.6, move),
          dt - 3.18,
        );
        break;
      }
      case 4: {
        const w = 454,
          x = (600 - w) / 2,
          y = 241;
        shot("edited", x, y, w);
        const yy = y + ((16 + 5 * 21.23 - 1) * w) / images.edited.w;
        box(x + 9, yy - 3, ko ? 151 : 127, 28, 6, null, "#4e48e8", 2);
        point(x - 13, yy + 10, 5, "#7af5d9");
        break;
      }
      case 5: {
        box(33, 273, 534, 57, 12, "#cbf4e9");
        text("Schedule.xlsx", 54, 310, 21, green, { mono: true });
        text(
          tr("Reopened in OMNI", "OMNI에서 다시 열기"),
          546,
          309,
          17,
          green,
          { align: "right", weight: 710 },
        );
        const a = shot("sheet", 33, 353, 534);
        trace(a("room"), ease(dt / 0.4));
        text("0042    0058    0136", 300, 582, 29, ink, {
          mono: true,
          align: "center",
        });
        break;
      }
      case 6: {
        const w = 398,
          h = (images.programme.h * w) / images.programme.w;
        ctx.save();
        box(101, 234, 398, 386, 18, "#fff", "#cad1f2", 2);
        ctx.clip();
        const y = 234 - (h - 386) * smooth((dt - 0.17) / 1.55);
        const { bitmap } = images.programme;
        ctx.drawImage(bitmap, 101, y, w, h);
        const a = images.programme.anchors.middle,
          s = w / images.programme.w;
        if (dt > 1.23)
          trace(
            { x: 101 + a.x * s, y: y + a.y * s, w: a.w * s, h: a.h * s },
            ease((dt - 1.23) / 0.4),
          );
        ctx.restore();
        break;
      }
      case 7: {
        text(one, 300, 167, 57, first, {
          align: "center",
          limit: 534,
          weight: 840,
        });
        text(two, 300, 233, 57, accent, {
          align: "center",
          limit: 534,
          weight: 840,
        });
        box(42, 540, 516, 75, 19, "#fff");
        text("nanjjang.github.io/OMNI/#paste", 300, 587, 23, ink, {
          align: "center",
          mono: true,
          limit: 476,
        });
        text(caption, 300, 664, 19, small, {
          align: "center",
          limit: 518,
          weight: 660,
        });
      }
    }
    ctx.restore();
    if (!fin)
      text(caption, 300, 661, ko ? 19 : 18, small, {
        align: "center",
        limit: 540,
        weight: 700,
        spacing: -0.35,
      });
  };
}
