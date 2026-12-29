// A fictional one-day programme. A staff-only row and internal notes are
// deliberately present in the source to demonstrate the export boundary.
const slots = [
  [
    "09:00",
    "Sketching with light",
    "빛으로 그리는 스케치",
    0,
    0,
    "Ari Silva",
    "최윤서",
  ],
  [
    "09:45",
    "A tiny weather station",
    "손바닥 기상 관측소",
    1,
    2,
    "Maya Chen",
    "김하늘",
  ],
  [
    "10:30",
    "The quietest corners of a city",
    "도시에서 가장 조용한 곳",
    2,
    1,
    "Jun Kim",
    "이서진",
  ],
  ["10:30", "Paper that moves", "움직이는 종이", 3, 3, "Alex Park", "박가을"],
  [
    "11:20",
    "Type on a small screen",
    "작은 화면의 글자",
    0,
    0,
    "Noa Costa",
    "한솔",
  ],
  [
    "12:00",
    "Staff setup",
    "운영진 사전 준비",
    1,
    2,
    "STAFF-Q17",
    "STAFF-Q17",
    false,
  ],
  [
    "13:00",
    "Build a pocket field guide",
    "나만의 식물 도감 만들기",
    1,
    2,
    "Ava Kim",
    "김보라",
  ],
  [
    "13:00",
    "Two inks, four colours",
    "잉크 두 개로 네 가지 색을",
    3,
    3,
    "Emi Tan",
    "이유진",
  ],
  ["14:10", "Recording rain", "빗소리 채집", 2, 1, "Maya Chen", "김하늘"],
  [
    "14:50",
    "Design for one hand",
    "한 손으로 쓰는 인터페이스",
    0,
    0,
    "Alex Park",
    "박가을",
  ],
  [
    "15:30",
    "Printing a small atlas",
    "작은 지도책 인쇄하기",
    3,
    3,
    "Evan Lee",
    "이준호",
  ],
  [
    "16:25",
    "A room full of echoes",
    "메아리로 채운 방",
    2,
    1,
    "Sam Park",
    "배하진",
  ],
  [
    "17:10",
    "Code a moving poster",
    "코드로 만드는 움직이는 포스터",
    1,
    2,
    "Jun Kim",
    "이서진",
  ],
];
export function guideSample(ko = false) {
  const tracks = ko
    ? ["디자인", "코드", "소리", "인쇄"]
    : ["Design", "Code", "Sound", "Print"];
  const rooms = ko
    ? ["동쪽 작업실", "소리방", "실험실 2", "인쇄소"]
    : ["East studio", "Listening room", "Lab 2", "Print shop"];
  const keys = ko
    ? ["시각", "프로그램", "분야", "장소", "진행", "공개 여부", "내부 메모"]
    : ["Time", "Session", "Track", "Room", "Host", "Publish", "Internal note"];
  const permitted = ko ? "공개" : "Yes";
  return {
    table: {
      keys,
      rows: slots.map(
        ([time, en, kr, topic, room, who, name, live = true], i) => [
          time,
          ko ? kr : en,
          tracks[topic],
          rooms[room],
          ko ? name : who,
          live ? permitted : ko ? "비공개" : "No",
          "CREW-" + (885 + i),
        ],
      ),
    },
    form: {
      language: ko ? "ko" : "en",
      title: ko ? "열린 작업실" : "Open Studio Day",
      summary: ko
        ? "토요일 워크숍 · 마음에 드는 수업을 골라 보세요."
        : "Saturday workshops · Bookmark your own programme.",
      selected: [0, 1, 2, 3, 4],
      heading: 1,
      group: 2,
      lead: 0,
      scope: { field: 5, value: permitted },
      tone: "forest",
      layout: "list",
    },
  };
}
