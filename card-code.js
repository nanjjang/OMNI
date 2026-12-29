import { encode } from "uqr";
import jsQR from "jsqr";
import { makeLink, parseLink } from "./share.js";

// The visible QR is the only payload. No PNG metadata, stored document,
// hidden row data or arbitrary address is needed to open the tool offline.
const host = "https://nanjjang.github.io/OMNI/";
export function toolCode(tool) {
  const url = makeLink(tool, host);
  const matrix = encode(url, { border: 4, ecc: "M", maxVersion: 22 });
  return { url, ...matrix };
}
export function readToolCode(pixels) {
  const result = jsQR(pixels.data, pixels.width, pixels.height, {
    inversionAttempts: "dontInvert",
  });
  if (!result) return null;
  const value = result.data;
  if (!value.startsWith(host + "#tool=")) throw Error("unsupported");
  return parseLink(value.slice(host.length));
}

export async function scanCard(file) {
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
      const result = readToolCode(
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
