import { tr } from "./locale.js";

// Keep the featured scenario a normal launcher. Searching always returns
// the same examples in compact form with the same keyboard interaction.
const areas = [
  ["all", "All", "전체", "handoff"],
  [
    "notes",
    "Notes",
    "메모",
    "paste",
    ["paste", "relay", "reply", "messages", "roundtrip", "pieces"],
  ],
  [
    "tables",
    "Spreadsheets",
    "스프레드시트",
    "pickup",
    [
      "handoff",
      "pickup",
      "review",
      "shifts",
      "dispatch",
      "project",
      "roundtrip",
      "origin",
      "match",
      "duplicates",
    ],
  ],
  [
    "transform",
    "Rules",
    "규칙",
    "teach",
    ["teach", "trace", "routes", "pieces", "match", "duplicates", "origin"],
  ],
  [
    "events",
    "Events",
    "행사",
    "twodesks",
    [
      "twodesks",
      "relay",
      "reply",
      "arrivals",
      "checkin",
      "guide",
      "badges",
      "shifts",
    ],
  ],
];
const stories = {
  handoff: [
    ["Order 0460 · 2 proposed edits", "주문 0460 · 수정 제안 2건"],
    ["One desk moved. What changes?", "창구만 옮기면 어떻게 될까요?"],
    [
      "Keep your quantity. See the new time and place before saving an Excel copy with its formatting.",
      "내가 고친 수량은 그대로 두세요. 새 시간과 장소를 확인하고 서식을 유지한 엑셀 사본을 저장해요.",
    ],
  ],
  reply: [
    ["4 notes · 3 to share", "메모 4개 · 공유할 수업 3개"],
    ["Can you check the schedule?", "시간표 좀 확인해 줄래요?"],
    [
      "Send an offline page with just the public workshops. Let a teammate fix the times and rooms.",
      "내부 일정은 빼고 수업만 담은 페이지를 만들어요. 동료는 시각과 장소를 고쳐 답장할 수 있어요.",
    ],
  ],
  roundtrip: [
    ["3 notes · 2 workbooks", "메모 3개 · 엑셀 2개"],
    ["We both edited the schedule.", "같은 시간표를 둘이 고쳤어요."],
    [
      "You moved a workshop. A teammate moved it too. Pick the room to keep.",
      "동료와 내가 같은 수업을 다른 장소로 옮겼어요. 어느 쪽을 남길까요?",
    ],
  ],
  paste: [
    ["3 notes · 1 room change", "메모 3개 · 장소 변경 1건"],
    ["Move just one workshop.", "한 수업만 옮겨 보세요."],
    [
      "Turn notes into a table. Change one room and follow that cell back to the exact line.",
      "메모를 표로 바꿔요. 같은 장소가 두 번 나와도 고른 칸에 해당하는 줄만 고쳐요.",
    ],
  ],
  pickup: [
    ["Orders + pickup times", "주문표 + 수령 시간표"],
    ["Find the right pickup time.", "언제 어디서 받으면 될까요?"],
    [
      "Look up each order in a second sheet and make a label with the right place and time.",
      "주문마다 다른 시트에서 수령 시각과 장소를 찾아 라벨에 넣어요.",
    ],
  ],
  teach: [
    ["Product codes", "상품 번호"],
    ["Two rules fit. Which one works?", "두 규칙 중 어느 쪽일까요?"],
    [
      "Show OMNI two examples. Look at the one product that tells the rules apart.",
      "예시 두 개를 입력한 뒤 두 규칙의 결과가 달라지는 상품을 확인해요.",
    ],
  ],
  twodesks: [
    ["4 check-ins · 3 guests", "출석 4건 · 참가자 3명"],
    ["Two desks. One guest list.", "두 접수대의 명단을 하나로."],
    [
      "A guest checked in twice. Merge both offline lists and keep the earlier time.",
      "두 곳에서 출석한 손님이 있어요. 명단을 합치고 이른 시각만 남겨 보세요.",
    ],
  ],
};
const aliases = {
  relay:
    "qr code phone scanner camera share exchange desk transfer offline lesson one device relay reply inbox review scan image schedule request camera link 코드 이미지 확인 답장 시간표 카메라 폰 스캔 공유 검토 두 기기 오프라인 확인 수정",
  handoff:
    "excel changes reply review offline order 0460 b3 desk workbook formatting xlsx file change set approve 엑셀 사본 서식 검토 답장 수정 창구 수령 주문",
  reply:
    "메모 검토 페이지 답장 HTML JSON 오프라인 편집 수정본 공유 일정 양식 폼 privacy offline page response edits review reply form permissions notes schedule",
  project:
    "project workspace restore replay save offline excel xlsx join .omni.json CLI 프로젝트 엑셀 저장 복구 작업 이어하기 열기",
  roundtrip:
    "동료 협업 수정본 엑셀 합치기 메모 충돌 복원 xlsx excel merge review offline sync conflict edit changes original",
  twodesks:
    "check in merge attendance check-in combine 합치기 병합 중복출석 데스크 명단 오프라인",
  paste: "clipboard 붙여넣기 붙여 넣기 복사 excel 메모 엑셀 notes paste",
  messages: "정리 추출 parse split extract fields",
  origin: "where from trace source lookup audit 원본 추적 경로",
  pickup: "excel xlsx 엑셀 join lookup vlookup sheet",
  dispatch: "excel xlsx 스프레드시트 fill template 양식",
  review: "excel xlsx 파일 엑셀 비교 diff 변경 사항",
  guide:
    "guide program programme schedule timetable bookmark 시간표 워크숍 명단 북마크 검색 안내서",
  trace: "visual edit provenance transformation 결과 원본 바꾸기",
  badges: "명찰 인쇄 qr print label",
  arrivals: "scan check in camera qr 출석 카메라 스캔",
  shifts: "excel xlsx lookup 엑셀 기준 열 키 연결",
};
const folded = (t) => t.normalize("NFKC").toLowerCase();
export function matchesExample([id, ...text], words) {
  const corpus = folded(
    [
      id,
      ...text,
      aliases[id] || "",
      ...(stories[id]?.flat() || []),
      ...areas
        .filter((group) => group[4]?.includes(id))
        .flatMap((g) => g.slice(1, 3)),
    ].join(" "),
  );
  return words.every((term) => corpus.includes(term));
}
export function examplePicker({ host, groups, status, query, redraw }) {
  let area = areas[0];
  function reset() {
    area = areas[0];
    groups.setAttribute("aria-label", tr("Example topics", "예시 주제"));
    groups.replaceChildren(
      ...areas.map((group) => {
        const tab = document.createElement("button");
        tab.textContent = tr(group[1], group[2]);
        tab.dataset.topic = group[0];
        tab.onclick = () => {
          area = group;
          redraw();
        };
        return tab;
      }),
    );
  }
  function filter(items) {
    const q = folded(query.value).trim();
    const words = q.split(/\s+/u);
    const [, , , lead, ids] = area;
    const active = items.filter(([id, ...text]) => {
      if (ids && !ids.includes(id)) return false;
      if (!q) return true;
      return matchesExample([id, ...text], words);
    });
    for (const tab of groups.children)
      tab.setAttribute("aria-pressed", String(tab.dataset.topic === area[0]));
    const count = active.length;
    status.textContent = tr(
      count + (count === 1 ? " example" : " examples"),
      "예시 " + count + "개",
    );
    host.classList.toggle("hasSpotlight", !q && count > 0);
    const ordered = q
      ? active
      : active.sort(([a], [b]) => Number(b === lead) - Number(a === lead));
    return ordered.map((item) => ({
      item,
      promote: !q && item[0] === lead ? stories[lead] : null,
    }));
  }
  return { reset, filter };
}
export function feature(button, copy, story) {
  button.className = "spotlight";
  const [kicker, heading, summary] = story;
  const make = (tag, cls, content) => {
    const t = document.createElement(tag);
    t.className = cls;
    t.textContent = content;
    return t;
  };
  const action = make("span", "storyOpen", tr("Open example", "예시 열기"));
  const arrow = make("span", "", "→");
  arrow.setAttribute("aria-hidden", "true");
  action.append(arrow);
  copy.replaceChildren(
    make("span", "storyMeta", tr(...kicker)),
    make("b", "storyTitle", tr(...heading)),
    make("small", "storySummary", tr(...summary)),
    action,
  );
}
