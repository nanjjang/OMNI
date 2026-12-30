// Derive lightweight streamable copies from the final local masters.
// A sharing app may scale them down again. Decode that actual result.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import assert from "node:assert/strict";
import jsQR from "jsqr";
import { demoURL } from "./handoff-scenes.js";

const ffmpeg = (...args) =>
  execFileSync("ffmpeg", ["-nostdin", "-v", "error", ...args], {
    windowsHide: true,
    maxBuffer: 8 << 20,
  });
function verify(file) {
  for (const t of ["26.7", "29.5"]) {
    const pixels = ffmpeg(
      "-ss",
      t,
      "-i",
      file,
      "-frames:v",
      "1",
      "-an",
      "-vf",
      "scale=384:480",
      "-pix_fmt",
      "rgba",
      "-f",
      "rawvideo",
      "-",
    );
    const result = jsQR(new Uint8ClampedArray(pixels), 384, 480);
    assert.equal(result?.data, demoURL, file + " at " + t);
  }
  console.log(file, statSync(file).size, "bytes. QR reads at 384px.");
}
for (const lang of ["ko", "en"]) {
  const master = "work/OMNI-Handoff-" + lang + ".mp4";
  const folder = "docs/watch" + (lang === "ko" ? "-ko" : "") + "/";
  const mobile = folder + "film.mp4";
  if (!process.argv.includes("--check")) {
    verify(master);
    mkdirSync(folder, { recursive: true });
    ffmpeg(
      "-y",
      "-i",
      master,
      "-vf",
      "scale=800:1000:flags=lanczos,fps=24",
      "-threads",
      "4",
      "-c:v",
      "libx264",
      "-crf",
      "19",
      "-preset",
      "slow",
      "-g",
      "48",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "112k",
      "-movflags",
      "+faststart",
      mobile,
    );
    ffmpeg(
      "-y",
      "-ss",
      "2.6",
      "-i",
      mobile,
      "-frames:v",
      "1",
      "-q:v",
      "88",
      folder + "poster.webp",
    );
  }
  verify(mobile);
}
