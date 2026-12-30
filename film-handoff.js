// node film-handoff.js [--ko] [--render] [--sound=path/to/original.wav]
// Rendering produces a silent movie. Use only audio cleared for distribution.
import { encode } from "uqr";
import { captureHandoff } from "./demo-handoff.js";
import { composeHandoff } from "./handoff-motion.js";
import { chapterList, demoURL, duration } from "./handoff-scenes.js";
import { renderFilm } from "./render-film.js";

const ko = process.argv.includes("--ko");
const capture = await captureHandoff(ko);
await renderFilm({
  capture,
  compose: composeHandoff,
  steps: chapterList(ko, capture.proof.size),
  sample: [2.75, 7.0, 11.26, 14.73, 18.88, 22.2, 25.14, 29.3],
  title: "Handoff",
  duration,
  gain: 5.8,
  props: {
    qr: encode(demoURL, { border: 4, ecc: "M" }).data,
    address: demoURL.slice("https://".length),
  },
});
