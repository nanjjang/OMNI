export async function compress(file, limit, mime, canvas) {
  if (!["image/png", "image/webp", "image/jpeg"].includes(file.type))
    throw Error("Choose a PNG, JPEG or WebP image.");
  if (!Number.isFinite(limit) || limit < 1024 || limit > 102400000)
    throw Error("Enter 1–100,000 KiB.");
  const source = await createImageBitmap(file);
  try {
    if (source.width * source.height > 40000000)
      throw Error("Use an image below 40 megapixels.");
    let scale = Math.min(1, 8192 / Math.max(source.width, source.height));
    for (let round = 0; round < 16; round++) {
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      if (mime === "image/jpeg") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      let low = 0.45,
        high = 0.98,
        best;
      for (let i = 0; i < 8; i++) {
        const q = i === 0 ? low : (low + high) / 2;
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, mime, q),
        );
        if (!blob || blob.type !== mime)
          throw Error("Your browser cannot encode this format.");
        if (blob.size <= limit) {
          best = blob;
          low = q;
        } else {
          high = q;
          if (i === 0) break;
        }
      }
      if (best) return best;
      scale *= 0.78;
    }
    throw Error("Increase the size limit.");
  } finally {
    source.close();
  }
}
