// Shared Playwright and ffmpeg pipeline. The browser never needs a network.
import { chromium } from "playwright";
import { once } from "node:events";
import { spawn, execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { motionBase } from "./motion-base.js";
export async function renderFilm({
  capture,
  compose,
  steps,
  sample,
  title,
  duration,
  gain,
  props = {},
}) {
  const fps = 30;
  const ko = capture.lang === "ko";
  const { folder, images, head, logo, lang } = capture;
  const sound = process.argv.find((x) => x.startsWith("--sound="))?.slice(8);
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 600, height: 750 },
      deviceScaleFactor: 2,
      offline: true,
      locale: ko ? "ko-KR" : "en-US",
    });
    await p.setContent(
      "<!doctype html><style>" +
        head +
        'body{margin:0}canvas{display:block;width:600px;height:750px}</style><canvas width="1200" height="1500"></canvas>',
    );
    await p.evaluate(motionBase, { ko, images, logo });
    await p.evaluate(compose, { ko, steps, ...props });
    async function frame(seconds) {
      return Buffer.from(
        await p.evaluate((t) => {
          window.render(t);
          return document.querySelector("canvas").toDataURL().split(",")[1];
        }, seconds),
        "base64",
      );
    }
    for (const [i, t] of sample.entries())
      writeFileSync(folder + "scene-" + i + ".png", await frame(t));
    execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-y",
        "-i",
        folder + "scene-%d.png",
        "-vf",
        "scale=285:-1,tile=4x2:padding=3:color=white",
        "-frames:v",
        "1",
        folder + "proof.png",
      ],
      { windowsHide: true },
    );
    if (process.argv.includes("--render")) {
      const movie = spawn(
        "ffmpeg",
        [
          "-v",
          "error",
          "-y",
          "-f",
          "image2pipe",
          "-framerate",
          String(fps),
          "-c:v",
          "png",
          "-i",
          "-",
          "-c:v",
          "libx264",
          "-threads",
          "5",
          "-pix_fmt",
          "yuv420p",
          "-vf",
          "scale=out_color_matrix=bt709:out_range=tv",
          "-colorspace",
          "bt709",
          "-color_primaries",
          "bt709",
          "-color_trc",
          "bt709",
          "-crf",
          "15",
          "-movflags",
          "+faststart",
          folder + "mute.mp4",
        ],
        { stdio: ["pipe", "ignore", "inherit"], windowsHide: true },
      );
      const closed = once(movie, "close");
      try {
        for (let i = 0; i < duration * fps; i++) {
          if (!movie.stdin.write(await frame(i / fps)))
            await once(movie.stdin, "drain");
          if (i % 150 === 0) console.log(lang, "t =", i / fps);
        }
      } finally {
        movie.stdin.end();
      }
      assert.equal((await closed)[0], 0);
      if (sound)
        execFileSync(
          "ffmpeg",
          [
            "-v",
            "error",
            "-y",
            "-i",
            folder + "mute.mp4",
            "-i",
            sound,
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-af",
            "volume=" + gain + "dB,aresample=48000",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            "-t",
            String(duration),
            "work/OMNI-" + title + "-" + lang + ".mp4",
          ],
          { windowsHide: true, stdio: "inherit" },
        );
    }
  } finally {
    await browser.close();
  }
}
