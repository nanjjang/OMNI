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

export async function scanImage(file, decode = readCode) {
  if (
    !file ||
    file.size > 50_000_000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("image");
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 40_000_000) throw Error("image");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // Phone photos can be large. Keep the search bounded and retry at a
    // second scale when interpolation interferes with the module grid.
    for (const size of [1050, 1650]) {
      const factor = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * factor));
      canvas.height = Math.max(1, Math.round(bitmap.height * factor));
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const result = decode(
        ctx.getImageData(0, 0, canvas.width, canvas.height),
      );
      if (result) return result;
      if (factor === 1) break;
    }
    throw Error("unreadable");
  } finally {
    bitmap.close();
  }
}
