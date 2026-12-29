import jsQR from "jsqr";

export function readCode(pixels) {
  return (
    jsQR(pixels.data, pixels.width, pixels.height, {
      inversionAttempts: "dontInvert",
    })?.data ?? null
  );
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
