// Browser canvas utilities shared by the filmed walkthroughs.
export async function motionBase({ ko, images, logo }) {
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const decode = async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  };
  const brand = await decode(
    "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(
        logo
          .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
          .replace('width="38"', 'width="154"')
          .replace('height="38"', 'height="154"'),
      ),
  );
  await Promise.all(
    Object.values(images).map(async (v) => {
      v.bitmap = await decode(v.data);
    }),
  );
  await Promise.all([
    document.fonts.load("810 50px Manrope"),
    document.fonts.load("600 23px jetbrains-mono"),
  ]);
  const tr = (en, kr) => (ko ? kr : en);
  const unit = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => 1 - (1 - unit(x)) ** 4;
  const smooth = (x) => unit(x) ** 2 * (3 - 2 * unit(x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ink = "#151b39",
    blue = "#4945e9",
    green = "#056a5b",
    dark = "#11162c";
  const sans = 'Manrope, "Malgun Gothic", sans-serif',
    code = 'jetbrains-mono, Consolas, "Malgun Gothic", monospace';
  function text(str, x, y, size, color = ink, options = {}) {
    ctx.save();
    ctx.font =
      (options.mono ? "610" : options.weight || 810) +
      " " +
      size +
      "px " +
      (options.mono ? code : sans);
    ctx.fillStyle = color;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = options.align || "left";
    ctx.letterSpacing =
      (options.spacing ?? (options.mono ? -0.42 : -size * 0.043)) + "px";
    const width = ctx.measureText(str).width;
    if (options.limit && width > options.limit) {
      const scale = options.limit / width;
      if (scale < 0.795) throw Error("Retype the caption: " + str);
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      x = 0;
      y = 0;
    }
    ctx.fillText(str, x, y);
    ctx.restore();
    return width;
  }
  function box(x, y, w, h, r, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function point(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function shot(name, x, y, w, r = 14, depth = 1) {
    const { bitmap, w: width, h: height, anchors } = images[name];
    const ratio = w / width,
      h = height * ratio;
    if (x < -1 || x + w > 601 || y + h > 751)
      throw Error("Crop outside the frame: " + name);
    ctx.save();
    ctx.shadowColor = "rgba(19,27,81," + 0.19 * depth + ")";
    ctx.shadowOffsetY = 16 * depth;
    ctx.shadowBlur = 42 * depth;
    box(x, y, w, h, r, "#fff");
    ctx.restore();
    ctx.save();
    box(x, y, w, h, r);
    ctx.clip();
    ctx.drawImage(bitmap, x, y, w, h);
    ctx.restore();
    return (key) => {
      const a = anchors[key];
      return {
        x: x + ratio * a.x,
        y: y + ratio * a.y,
        w: ratio * a.w,
        h: ratio * a.h,
      };
    };
  }
  function trace(a, intensity = 1, color = blue, shrink = 1) {
    ctx.save();
    ctx.globalAlpha *= intensity;
    box(
      a.x + shrink,
      a.y + shrink,
      a.w - 2 * shrink,
      a.h - 2 * shrink,
      7,
      null,
      color,
      2.3,
    );
    ctx.restore();
  }
  function cursor(x, y, press = -1) {
    ctx.save();
    if (press > 0 && press < 0.53) {
      const t = press / 0.53;
      ctx.globalAlpha *= 1 - t;
      point(x, y, 25 * ease(t), "#6159f349");
      ctx.lineWidth = 2;
      ctx.strokeStyle = blue;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.translate(x, y);
    const scale = 1 - 0.15 * Math.sin(Math.PI * unit(press / 0.22));
    ctx.scale(scale, scale);
    ctx.rotate(-0.19);
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.shadowColor = "#19204d50";
    ctx.fillStyle = dark;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    const tip = new Path2D("M0 0 L2 32 L10 24 L18 39 L25 35 L17 21 L29 19 Z");
    ctx.fill(tip);
    ctx.stroke(tip);
    ctx.restore();
  }
  window.movieTools = {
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
  };
}
