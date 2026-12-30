import { tr } from "./locale.js";
import { examplePicker, feature } from "./example-picker.js";
import { illustration } from "./gallery-art.js";
import { saveHere, removeTool, recall } from "./shelf.js";
import { referencedFields } from "./headers.js";
import { decodeRecipe } from "./recipe.js";
const $ = (id) => document.getElementById(id);
const recipes = [
  [
    "Product links",
    "상품 링크",
    1,
    [
      {
        name: "URL",
        template: "https://example.org/{{Product|slug}}?sku={{SKU}}",
      },
    ],
  ],
  [
    "Shipping labels",
    "배송 라벨",
    2,
    [
      {
        name: "배송",
        template: "[{{번호}}] {{이름}} 님 | {{도시}} · {{상품}}",
      },
    ],
  ],
  [
    "Event badges",
    "참가 명찰",
    0,
    [{ name: "Badge", template: "{{Code}} / {{Name}} · {{Team|upper}}" }],
  ],
  [
    "First & last names",
    "이름 분리",
    0,
    [
      { name: "First", template: "{{Name|first}}" },
      { name: "Last", template: "{{Name|last}}" },
    ],
  ],
  [
    "Map search links",
    "지도 검색 링크",
    0,
    [
      {
        name: "Map",
        template: "https://www.openstreetmap.org/search?query={{City|url}}",
      },
    ],
  ],
  [
    "Product catalog",
    "상품 카탈로그",
    1,
    [
      { name: "Item", template: "{{SKU}} / {{Product}}" },
      { name: "USD", template: "$ {{Price}}" },
    ],
  ],
];

export const starters = [
  [
    "reply",
    "Send a review page",
    "검토 페이지 보내기",
    "Share three workshops. Keep the team roster private.",
    "담당자와 내부 일정은 빼고 수업 세 개만 보내요.",
  ],
  [
    "relay",
    "Trade edits by QR",
    "QR로 수정 주고받기",
    "Send three workshops. Try both sides on one screen.",
    "수업 세 개를 보내고 한 화면에서 답장까지 체험해요.",
  ],
  [
    "handoff",
    "Review a workbook reply",
    "통합 문서 답장 검토",
    "Change the pickup desk. Keep your quantity and formatting.",
    "수량과 서식은 그대로 두고 수령 창구만 바꿔요.",
  ],
  [
    "roundtrip",
    "Review Excel edits",
    "엑셀 수정 반영",
    "Compare a teammate’s changes with your notes.",
    "동료의 수정본과 내 메모를 비교해요.",
  ],
  [
    "project",
    "Resume a project",
    "프로젝트 이어하기",
    "Reopen two linked tables at order 0460.",
    "연결된 표 두 개를 0460번 주문에서 다시 열어요.",
  ],
  [
    "twodesks",
    "Merge attendance",
    "출석부 합치기",
    "Keep the earliest time for a guest who arrived twice.",
    "두 번 출석한 손님의 이른 시각만 남겨요.",
  ],
  [
    "paste",
    "Edit notes as a table",
    "메모를 표에서 편집",
    "Fix one room in a list of workshop notes.",
    "여러 수업 메모에서 한 곳만 바꿔요.",
  ],
  [
    "trace",
    "Edit the result",
    "결과 직접 편집",
    "Follow an extra digit back to the product code.",
    "잘못 들어간 숫자가 어디서 왔는지 찾아요.",
  ],
  [
    "teach",
    "Find a rule by example",
    "예시로 규칙 찾기",
    "Give two answers. Pick the result where rules disagree.",
    "예시 두 개로 시작해 헷갈리는 행의 답을 골라요.",
  ],
  [
    "pickup",
    "Link two sheets",
    "시트 두 개 연결",
    "Bring pickup times into a list of orders.",
    "주문표에 창구별 수령 시간을 연결해요.",
  ],
  [
    "guide",
    "Interactive guide",
    "대화형 가이드",
    "Turn a schedule into a searchable offline file.",
    "일정표로 검색하고 북마크하는 가이드를 만들어요.",
  ],
  [
    "checkin",
    "Event check-in",
    "행사 체크인",
    "Fill a form to issue a numbered QR badge.",
    "양식을 채우면 번호가 붙은 QR 명찰이 나와요.",
  ],
  [
    "arrivals",
    "Scan QR passes",
    "패스 읽고 출석 확인",
    "Try a sample pass twice. Count one arrival.",
    "같은 패스를 두 번 읽어도 한 명만 출석해요.",
  ],
  [
    "origin",
    "Trace a value",
    "값의 출처 찾기",
    "Follow an order to its time on another sheet.",
    "다른 시트에서 수령 시간을 가져온 경로를 봐요.",
  ],
  [
    "dispatch",
    "Fill an Excel workbook",
    "엑셀 빈칸 채우기",
    "Keep the other sheets, styles and order IDs.",
    "다른 시트와 서식, 주문번호를 그대로 유지해요.",
  ],
  [
    "review",
    "Review two spreadsheets",
    "두 표의 변경 사항 검토",
    "Find changes and save only the ones you choose.",
    "바뀐 내용을 확인하고 선택한 항목만 새 파일에 반영해요.",
  ],
  [
    "shifts",
    "Find the missing key",
    "두 번째 기준 찾기",
    "One desk, two shifts. Match the right person.",
    "같은 창구라도 요일에 따라 담당자가 달라요.",
  ],
  [
    "badges",
    "Print QR badges",
    "QR 명찰 만들기",
    "Turn a guest list into print sheets.",
    "명단을 인쇄용 명찰로 바꿔요.",
  ],
  [
    "pieces",
    "Extract a product code",
    "상품 번호 추출",
    "Keep the right digits as lengths change.",
    "길이가 다른 번호도 골라요.",
  ],
  [
    "messages",
    "Messages to columns",
    "주문 메시지 정리",
    "Split repeating text into a table.",
    "반복되는 문장을 표로 정리해요.",
  ],
  [
    "routes",
    "Choose the right city",
    "도시 구분하기",
    "Resolve two fields with identical values.",
    "다른 행의 값으로 구분해요.",
  ],
  [
    "match",
    "Match column names",
    "열 이름 연결",
    "Fit a tool to different headers.",
    "내 표에 맞게 연결해요.",
  ],
  [
    "duplicates",
    "Find duplicate labels",
    "중복 라벨 찾기",
    "Catch mistakes before you export.",
    "중복 값과 빈칸을 확인해요.",
  ],
];
function text(tag, str) {
  const el = document.createElement(tag);
  el.textContent = str;
  return el;
}
function unavailable() {
  return tr(
    "Browser storage is unavailable. Use Download HTML to keep a tool.",
    "브라우저 저장 공간을 쓸 수 없어요. HTML 저장을 사용하세요.",
  );
}
export function gallery({
  button,
  compatible,
  apply,
  launch,
  currentTool,
  toolHTML,
}) {
  const modal = $("library"),
    query = $("browseFilter"),
    shelf = $("shelf");
  const tabs = modal.querySelectorAll("[data-view]");
  let view = "explore";
  const filter = (...terms) =>
    terms.join(" ").toLowerCase().includes(query.value.trim().toLowerCase());
  const picker = examplePicker({
    host: $("starters"),
    groups: $("topicGroups"),
    status: $("topicStatus"),
    query,
    redraw: draw,
  });
  function drawExamples() {
    const host = $("starters");
    host.replaceChildren();
    for (const {
      item: [id, en, ko, concept, desc],
      promote,
    } of picker.filter(starters)) {
      const el = button("", () => launch(id));
      el.dataset.starter = id;
      const detail = document.createElement("span");
      detail.className = "tileCopy";
      detail.append(text("b", tr(en, ko)), text("small", tr(concept, desc)));
      el.append(illustration(id), detail);
      if (promote) feature(el, detail, promote);
      host.append(el);
    }
    return host.children.length;
  }
  function drawRecipes() {
    const host = $("cards");
    host.replaceChildren();
    const entries = recipes.map(([en, ko, id, recipe]) => ({
      en,
      ko,
      id,
      recipe,
      demo: !compatible(recipe),
    }));
    entries.sort((a, b) => Number(a.demo) - Number(b.demo));
    for (const { en, ko, id, recipe, demo } of entries) {
      const source = referencedFields(recipe).join(" · ");
      const rule = recipe.map((c) => c.template).join("   ");
      if (!filter(en, ko, source, rule)) continue;
      const b = button("", () => apply(demo, id, structuredClone(recipe)));
      const summary = document.createElement("span");
      summary.className = "bar";
      const status = text(
        "small",
        demo
          ? tr("Try sample", "예시로 열기")
          : tr("Apply here", "현재 표에 적용"),
      );
      status.classList.toggle("usable", !demo);
      summary.append(text("b", tr(en, ko)), status);
      b.append(summary, text("code", rule));
      host.append(b);
    }
    return host.children.length;
  }
  function drawSaved() {
    shelf.replaceChildren();
    let saved;
    try {
      saved = recall();
    } catch {
      $("browseState").textContent = unavailable();
      return -1;
    }
    if (!saved.length) {
      $("browseState").textContent = tr(
        "Use Export mini app → Save to gallery to keep a tool here.",
        "미니 앱 만들기에서 갤러리에 저장을 누르면 여기에 도구가 생겨요.",
      );
      return -1;
    }
    for (const { key, tool } of saved) {
      const title = tool?.title || tr("Unreadable tool", "읽을 수 없는 도구");
      if (!filter(title, tool?.format, JSON.stringify(tool?.recipe))) continue;
      const record = document.createElement("div");
      const top = document.createElement("div");
      top.className = "bar";
      const remove = button(tr("Delete", "삭제"), () => {
        if (
          !confirm(
            tr("Delete this saved copy? ", "이 저장본을 삭제할까요? ") + title,
          )
        )
          return;
        try {
          removeTool(key);
          draw();
        } catch {
          $("browseState").textContent = unavailable();
        }
      });
      remove.setAttribute("aria-label", remove.textContent + " · " + title);
      top.append(text("b", title), remove);
      record.append(top);
      if (tool) {
        const { columns, input, lookup } = decodeRecipe(tool.recipe);
        const fields = input
          ? tr("Text lines", "텍스트 줄")
          : lookup
            ? tr("Linked tables · ", "연결된 표 · ") +
              lookup.on.map((pair) => pair.left + " ↔ " + pair.right).join(", ")
            : referencedFields(columns).join(", ");
        const summary = text(
          "small",
          fields +
            " → " +
            tool.format.toUpperCase() +
            (tool.form ? tr(" + form", " + 입력 양식") : "") +
            (tool.layout ? tr(" + labels", " + 라벨") : ""),
        );
        const links = document.createElement("div");
        links.className = "bar";
        for (const download of [false, true]) {
          const a = text(
            "a",
            download
              ? tr("Download HTML", "HTML 저장")
              : tr("Open tool ↗", "도구 열기 ↗"),
          );
          a.href = "#";
          if (download) a.download = "omni-tool.html";
          else {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          a.onclick = () => {
            const url = URL.createObjectURL(
              new Blob([toolHTML(tool)], { type: "text/html;charset=utf-8" }),
            );
            a.href = url;
            setTimeout(() => {
              URL.revokeObjectURL(url);
              if (a.href === url) a.href = "#";
            }, 30000);
          };
          links.append(a);
        }
        const details = document.createElement("details");
        details.append(
          text("summary", tr("Review rules", "규칙 확인")),
          text("pre", JSON.stringify(tool, null, 2)),
        );
        record.append(summary, details, links);
      }
      shelf.append(record);
    }
    return shelf.children.length;
  }
  function draw() {
    for (const el of tabs)
      el.setAttribute("aria-pressed", String(el.dataset.view === view));
    $("starters").hidden = view !== "explore";
    $("topicLine").hidden = view !== "explore";
    $("browseHint").hidden = view === "explore";
    $("cards").hidden = view !== "recipes";
    shelf.hidden = view !== "saved";
    $("browseState").textContent = "";
    $("browseHint").textContent =
      view === "explore"
        ? tr(
            "Try a task with sample data.",
            "예시 데이터로 원하는 작업을 시작하세요.",
          )
        : view === "recipes"
          ? tr(
              "Matching recipes use the current table. Other recipes open sample data.",
              "맞는 규칙은 현재 표에 적용하고, 나머지는 예시로 열어요.",
            )
          : tr(
              "Stored in this browser profile. Download HTML to keep a separate copy.",
              "현재 브라우저 프로필에 저장됩니다. HTML 파일로 따로 보관할 수 있어요.",
            );
    const count =
      view === "explore"
        ? drawExamples()
        : view === "recipes"
          ? drawRecipes()
          : drawSaved();
    if (count === 0)
      $("browseState").textContent = tr(
        "No results. Try another name or field.",
        "결과가 없습니다. 다른 이름이나 열을 검색해 보세요.",
      );
    modal.scrollTop = 0;
  }
  function choose(next) {
    view = next;
    if (view === "explore") picker.reset();
    query.value = "";
    query.placeholder = tr("Search gallery", "갤러리 검색");
    draw();
  }
  tabs.forEach((tab) => (tab.onclick = () => choose(tab.dataset.view)));
  query.oninput = draw;
  query.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      const items = modal.querySelectorAll(
        "#starters:not([hidden]) button,#cards:not([hidden]) button,#shelf:not([hidden]) a[target]",
      );
      if (items.length === 1) items[0].click();
      else items[0]?.focus();
    }
  };
  $("openInbox").onclick = () => launch("inbox");
  $("recipes").onclick = () => {
    choose("explore");
    modal.showModal();
  };
  modal.onclose = () => {
    if (modal.open) return;
    query.value = "";
    shelf.replaceChildren();
  };
  $("keepTool").onclick = () => {
    const status = $("linkStatus");
    try {
      const result = saveHere(currentTool());
      status.textContent =
        result === null
          ? ""
          : result
            ? tr(
                "Saved in Gallery → Saved tools.",
                "갤러리의 저장한 도구에서 열 수 있어요.",
              )
            : tr("Already in your gallery.", "이미 저장된 도구입니다.");
    } catch (error) {
      status.textContent =
        error instanceof DOMException ? unavailable() : error.message;
    }
  };
  if (globalThis.chrome?.runtime?.id) {
    modal.querySelector('[data-view="saved"]').hidden = true;
  }
}
