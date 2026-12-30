// node film-notes.js [--ko] [--render] [--sound=path/to/local.wav]
// First generate the eight keyframes. --render also makes a silent movie.
// Only mix sound you have permission to distribute.
import { renderFilm } from "./render-film.js";
import { capture } from "./demo-notes.js";
import { composeNotes } from "./notes-motion.js";

const ko = process.argv.includes("--ko");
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
await renderFilm({
  capture: await capture(ko),
  compose: composeNotes,
  steps,
  sample: [2.23, 6.64, 10.98, 14.48, 17.16, 21.62, 25.02, 27.73],
  title: "Notes",
  duration: 28,
  gain: 3.1,
});
