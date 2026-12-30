import jsQR from "jsqr";

export function readCode(pixels) {
  return (
    jsQR(pixels.data, pixels.width, pixels.height, {
      inversionAttempts: "dontInvert",
    })?.data ?? null
  );
}

// On a phone a dense transfer can occupy less than a third of the frame.
// Use only one decode per tick. Revisit the full field of view between
// attempts so the scanner still handles large and off-centre codes.
export function readFrame(source, ctx, width, height, misses = 0) {
  const side = Math.min(width, height);
  let crop = side,
    size = Math.min(640, side),
    smooth = true;
  if (misses % 2 === 1) {
    const pass = misses % 6;
    crop = Math.round(side * (pass === 1 ? 0.6 : pass === 3 ? 0.75 : 0.55));
    size = pass === 1 ? 710 : pass === 3 ? 720 : 730;
    smooth = pass !== 5;
  }
  if (ctx.canvas.width !== size || ctx.canvas.height !== size)
    ctx.canvas.width = ctx.canvas.height = size;
  ctx.imageSmoothingEnabled = smooth;
  ctx.imageSmoothingQuality = misses % 2 ? "high" : "low";
  ctx.drawImage(
    source,
    (width - crop) / 2,
    (height - crop) / 2,
    crop,
    crop,
    0,
    0,
    size,
    size,
  );
  return readCode(ctx.getImageData(0, 0, size, size));
}

// Decode an image once even when several print regions need to be sampled.
// Coordinates are fractions of the EXIF-oriented bitmap. All pixel reads
// are bounded, regardless of the camera's capture resolution.
export async function inspectImage(file, visit) {
  if (
    !file ||
    file.size > 50_000_000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("image");
  const bitmap = await createImageBitmap(file);
  try {
    const { width: w, height: h } = bitmap;
    if (!w || !h || w * h > 40_000_000) throw Error("image");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    function sample(x, y, width, height, sizes, decode = readCode) {
      const original = Math.max(width * w, height * h);
      for (const bound of sizes) {
        const factor = Math.min(1, bound / original);
        canvas.width = Math.max(1, Math.round(w * width * factor));
        canvas.height = Math.max(1, Math.round(h * height * factor));
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(
          bitmap,
          x * w,
          y * h,
          width * w,
          height * h,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        const found = decode(
          ctx.getImageData(0, 0, canvas.width, canvas.height),
        );
        if (found) return found;
        if (factor === 1) break;
      }
      return null;
    }
    return await visit(sample, w / h);
  } finally {
    bitmap.close();
  }
}
export function scanImage(file, decode = readCode) {
  return inspectImage(file, (sample) => {
    const result = sample(0, 0, 1, 1, [1050, 1650], decode);
    if (!result) throw Error("unreadable");
    return result;
  });
}
