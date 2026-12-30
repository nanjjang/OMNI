// Chapters, rendered text and accessible subtitles have one timeline.
export const duration = 30;
export const demoURL = "https://nanjjang.github.io/OMNI/#handoff";
export const chapterList = (ko, bytes) =>
  ko
    ? [
        [
          0,
          "같은 셀을",
          "둘이 고쳤다면?",
          "보낸 수량은 5개. 나는 6개, 상대는 8개로 바꿨어요.",
        ],
        [
          4,
          "주문 세 건만",
          "골라 보내요.",
          "상대는 수량과 창구만 고칠 수 있어요.",
        ],
        [
          8,
          "돌아온 답장은",
          "딱 " + bytes + "바이트.",
          "주문 번호와 바뀐 두 항목의 이전 값, 새 값이 들어 있어요.",
        ],
        [
          12,
          "수량은 6개로 두고",
          "창구만 바꿔요.",
          "둘 다 고친 수량은 자동으로 선택되지 않아요.",
        ],
        [
          16,
          "B3로 옮기면",
          "몇 시에 받지?",
          "연결된 수령표에서 바뀔 시간과 장소를 미리 봐요.",
        ],
        [
          20,
          "엑셀 사본을",
          "다시 읽어 봐요.",
          "두 시트를 담은 사본에서 주문 표 전체를 대조해요.",
        ],
        [
          23,
          "주문 0460",
          "6개, B3 창구.",
          "내가 정한 수량은 그대로. F11만 바뀌었어요.",
        ],
        [
          26,
          "이번엔 직접",
          "골라 보세요.",
          "기기 안에서 처리  ·  오픈 소스  ·  MIT",
        ],
      ]
    : [
        [
          0,
          "Two people edit",
          "the same cell.",
          "You changed 5 to 6. They changed 5 to 8.",
        ],
        [
          4,
          "Send three orders",
          "for review.",
          "They can edit only the quantity and desk.",
        ],
        [
          8,
          "The reply fits in",
          bytes + " bytes.",
          "One order ID plus the old and new values for two fields.",
        ],
        [
          12,
          "Keep 6 units.",
          "Change only the desk.",
          "OMNI skips conflicts when you select simple edits.",
        ],
        [
          16,
          "Switch to B3.",
          "What else moves?",
          "Preview the new time and place from the pickup sheet.",
        ],
        [
          20,
          "Check the copy",
          "before saving.",
          "OMNI reopens the copy and checks every Dispatch value.",
        ],
        [
          23,
          "Order 0460.",
          "6 units. Desk B3.",
          "Only F11 changed in the saved workbook.",
        ],
        [
          26,
          "Which edit",
          "would you take?",
          "Runs locally  ·  Open source  ·  MIT",
        ],
      ];
