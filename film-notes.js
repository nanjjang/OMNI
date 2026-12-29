// node film-notes.js [--ko] [--render] [--sound=path/to/local.wav]
// First generate the eight keyframes. --render also makes a silent movie.
// Only mix sound you have permission to distribute.
import { chromium } from "playwright";
import { once } from "node:events";
import { spawn, execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { capture } from "./demo-notes.js";
import { composeNotes } from "./notes-motion.js";

const ko = process.argv.includes("--ko");
const { folder, images, head, logo, lang } = await capture(ko);
const sound = process.argv.find((x) => x.startsWith("--sound="))?.slice(8);
const steps = ko
  ? [
      [
        0,
        "같은 장소 두 번.",
        "하나만 바꿔요.",
        "09:45 수업만 실험실 2로 옮겨 볼게요.",
      ],
      [3.5, "메모 세 개를", "한 번에 붙여넣기", "항목 순서가 달라도 괜찮아요."],
      [
        7.8,
        "셀을 누르면",
        "원문이 보여요.",
        "두 번째 ‘동쪽 작업실’은 6번째 줄에 있어요.",
      ],
      [
        11.65,
        "새 장소를 적고",
        "바뀔 줄을 확인해요.",
        "강조된 부분만 바뀌어요.",
      ],
      [
        15.45,
        "6번째 줄만",
        "바뀌었어요.",
        "09:00 수업은 그대로 동쪽 작업실에서 열려요.",
      ],
      [
        19.25,
        "엑셀로 저장해도",
        "앞자리 0은 그대로.",
        "번호를 텍스트로 저장했어요.",
      ],
      [
        22.6,
        "참가자에게는",
        "시간표만 공유해요.",
        "행사용 번호는 빼고 시각, 수업, 장소만 담았어요.",
      ],
      [
        25.68,
        "내 메모로",
        "직접 해보세요.",
        "기기 안에서 처리  ·  오픈 소스  ·  MIT",
      ],
    ]
  : [
      [
        0,
        "Same room twice.",
        "Move just one.",
        "Only the 09:45 workshop moves to Lab 2.",
      ],
      [
        3.5,
        "Paste three notes",
        "in one go.",
        "The fields can appear in any order.",
      ],
      [
        7.8,
        "Pick a cell.",
        "Find its exact line.",
        "The second “East studio” is on line 6.",
      ],
      [
        11.65,
        "Type the new room.",
        "See the edit first.",
        "Only the highlighted text will change.",
      ],
      [
        15.45,
        "Just one line",
        "has changed.",
        "At 09:00, the room is still East studio.",
      ],
      [
        19.25,
        "Save to Excel.",
        "Keep every zero.",
        "OMNI saves each code as text.",
      ],
      [
        22.6,
        "Share a schedule.",
        "Skip the codes.",
        "Guests see the time, session and room.",
      ],
      [
        25.68,
        "Try it with",
        "your own notes.",
        "Runs locally  ·  Open source  ·  MIT",
      ],
    ];
const fps = 30,
  duration = 28;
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
  await p.evaluate(composeNotes, { ko, images, logo, steps });
  async function frame(seconds) {
    return Buffer.from(
      await p.evaluate((t) => {
        window.render(t);
        return document.querySelector("canvas").toDataURL().split(",")[1];
      }, seconds),
      "base64",
    );
  }
  const sample = [2.23, 6.64, 10.98, 14.48, 17.16, 21.62, 25.02, 27.73];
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
          "volume=3.1dB,aresample=48000",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-movflags",
          "+faststart",
          "-t",
          String(duration),
          "work/OMNI-Notes-" + lang + ".mp4",
        ],
        { windowsHide: true, stdio: "inherit" },
      );
  }
} finally {
  await browser.close();
}
