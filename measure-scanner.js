// Compare one full-frame read with the camera's retries. Repeat the two
// public examples at fixed rotations, offsets and session IDs. Half of
// the frames also get shear, blur and a JPEG round trip. This measures
// a synthetic image pipeline, not a real camera's focus or exposure.
import { parseOriginalPage } from "./review-page-data.js";
import { requestText } from "./review-request.js";
import { chromium } from "playwright";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { reviewCodes, reviewMatrix } from "./review-codes.js";
const b = await chromium.launch();
try {
  const p = await b.newPage();
  const reader = await build({
    entryPoints: ["qr-reader.js"],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "reader",
  });
  await p.addScriptTag({ content: reader.outputFiles[0].text });
  const cases = Array.from({ length: 18 }, (_, i) => {
    const raw = requestText(
      parseOriginalPage(
        readFileSync(
          "docs/reply" + (i % 2 ? "-ko" : "") + "/index.html",
          "utf8",
        ),
      ),
    );
    const code = reviewCodes("request", raw)[0].replace(
        /:1:[\w-]{8}:/,
        ":1:" +
          ("00000000" + (i * 376247 + 921000).toString(36)).slice(-8) +
          ":",
      ),
      matrix = reviewMatrix(code);
    return { code, matrix };
  });
  await p.evaluate(
    ({ list }) => {
      window.cases = list.map(({ code, matrix }) => {
        const qr = document.createElement("canvas");
        qr.width = qr.height = matrix.length * 8;
        const ctx = qr.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, qr.width, qr.height);
        ctx.fillStyle = "#091027";
        matrix.forEach((r, j) =>
          r.forEach((v, i) => {
            if (v) ctx.fillRect(i * 8, j * 8, 8, 8);
          }),
        );
        return { qr, code };
      });
    },
    { list: cases },
  );
  for (const side of [464, 372, 302, 258, 220, 188, 164]) {
    const out = await p.evaluate(async (side) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 640;
      const g = canvas.getContext("2d", { willReadFrequently: true });
      const results = [0, 0, 0, 0],
        modes = [0, 1, 3, 5];
      let wrong = 0,
        baseline = 0;
      const sub = document.createElement("canvas"),
        gg = sub.getContext("2d", { willReadFrequently: true });
      for (let i = 0; i < window.cases.length; i++) {
        const { qr, code } = cases[i];
        for (let pass = 0; pass < 2; pass++) {
          g.fillStyle = "#565763";
          g.fillRect(0, 0, 640, 640);
          g.save();
          g.translate(320 + ((i % 5) - 2) * 8, 320 + ((i % 3) - 1) * 5);
          g.rotate(0.018 + i * 0.009);
          g.imageSmoothingQuality = "high";
          if (pass) {
            g.filter = "blur(0.62px)";
            g.transform(1, 0.023, -0.08, 0.95, 0, 0);
          }
          g.drawImage(qr, -side / 2, -side / 2, side, side);
          g.restore();
          if (pass) {
            const img = await createImageBitmap(
              await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.76)),
            );
            g.drawImage(img, 0, 0);
            img.close();
          }
          if (reader.readCode(g.getImageData(0, 0, 640, 640)) === code)
            baseline++;
          for (let j = 0; j < modes.length; j++) {
            const result = reader.readFrame(canvas, gg, 640, 640, modes[j]);
            if (result === code) {
              results[j]++;
              break;
            }
            if (result) wrong++;
          }
        }
      }
      return {
        baseline,
        results,
        final: results.reduce((x, y) => x + y, 0),
        wrong,
      };
    }, side);
    console.log(
      side + "px out of 640, " + cases.length * 2 + " frames",
      JSON.stringify(out),
    );
    if (out.wrong)
      throw Error("Decoded a different value than the one displayed.");
  }
} finally {
  await b.close();
}
