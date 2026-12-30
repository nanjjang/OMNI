import { tr } from "./locale.js";
import { byId as $, el } from "./entry-fields.js";
import { illustration } from "./gallery-art.js";
import { starters } from "./gallery.js";
import { matchesExample } from "./example-picker.js";
import { describeRecord, findRecords, fold } from "./search-records.js";

// Commands use the actual controls and their permissions. An exported tool
// can search its own rows without offering actions from the authoring UI.
const actions = [
  [
    "pasteData",
    "Paste data",
    "붙여넣기",
    "clipboard notes messages text cards 메모 메시지 복사",
  ],
  [
    "open",
    "Open file",
    "파일 열기",
    "import upload csv excel xlsx tsv json markdown 불러오기 가져오기 엑셀",
  ],
  [
    "reviewTable",
    "Request edits",
    "수정 요청",
    "collect review feedback reply exchange share field changes workbook send 협업 검토 답장 보내기 공유 엑셀",
  ],
  [
    "workButton",
    "Local workspace",
    "로컬 작업 공간",
    "project snapshot save open .omni.json 프로젝트 보관 저장 열기",
  ],
  [
    "focusStudio",
    "Focus mode",
    "집중 모드",
    "view compact layout expand collapse 접기 펼치기",
  ],
  [
    "workSwitch",
    "Switch back",
    "이전 작업 복구",
    "undo import restore 이전 복구 되돌리기",
  ],
  [
    "recipes",
    "Gallery",
    "갤러리",
    "examples tasks tools templates recipes 예시 모음 서식",
  ],
  [
    "liveEdit",
    "Edit visually",
    "결과 직접 편집",
    "visual trace 원본 출처 바꾸기",
  ],
  [
    "teachOpen",
    "Find a rule by example",
    "예시로 규칙 찾기",
    "teach learn infer 변환 학습",
  ],
  [
    "inspect",
    "Inspect",
    "검사",
    "audit check errors duplicates 중복 검사 오류",
  ],
  ["showEntry", "Entry form", "입력 양식", "new record 등록"],
  [
    "extract",
    "Extract columns",
    "열 추출",
    "parse messages lines split text field 메시지 분리",
  ],
  [
    "pieceOpen",
    "Pick part of a field",
    "일부 추출",
    "split slice text 부분 분리",
  ],
  ["matchColumns", "Match columns", "열 연결", "headers 이름 맞추기"],
  ["toolMatch", "Match columns", "열 연결", "headers 이름 맞추기"],
  [
    "joinOpen",
    "Link tables",
    "표 연결",
    "lookup join vlookup reference merge 참조 병합",
  ],
  [
    "joinEdit",
    "Edit table link",
    "표 연결 수정",
    "lookup join reference 참조 연결",
  ],
  ["compare", "Compare tables", "표 비교", "diff merge changes 변경 병합"],
  ["rawView", "Edit source text", "원본 텍스트 편집", "paste csv 붙여넣기"],
  ["batchOpen", "Batch convert", "일괄 변환", "files zip bulk 여러 파일"],
  [
    "image",
    "Image fit",
    "이미지 압축",
    "photo resize png jpg webp picture 크기 사진",
  ],
  [
    "pack",
    "Export mini app",
    "미니 앱 만들기",
    "download share tool html api link node form qr 저장 도구 공유 양식",
  ],
  ["save", "Save recipe", "규칙 저장", "recipe json 내보내기"],
  ["load", "Open recipe", "규칙 열기", "recipe json 불러오기"],
  ["findOutput", "Find in output", "결과 검색", "search results cells 찾기"],
  [
    "printCards",
    "Print labels",
    "라벨 인쇄",
    "badges qr cards paper 명찰 출력",
  ],
  [
    "makeGuide",
    "Interactive guide",
    "안내서 만들기",
    "guide schedule publish 행사 안내 가이드",
  ],
  ["expand", "Expand output", "결과 확대", "open view 자세히"],
  [
    "download",
    "Download result",
    "결과 다운로드",
    "export save csv json tsv markdown 내보내기 저장",
  ],
  ["copy", "Copy result", "결과 복사", "clipboard 클립보드"],
  ["excel", "Save Excel", "엑셀 저장", "xlsx spreadsheet export 통합 문서"],
  [
    "copyBook",
    "Save a workbook copy",
    "원본 서식으로 사본 저장",
    "excel xlsx 엑셀",
  ],
  ["offlineOpen", "Use offline", "오프라인 사용", "install save 설치"],
  [
    "night",
    "Switch color theme",
    "화면 테마 변경",
    "dark light day night 다크 야간 밝은 어두운",
  ],
  ["undo", "Undo", "실행 취소", "change 되돌리기"],
  ["redo", "Redo", "다시 실행", "change"],
  ["blank", "New table", "새 표", "reset clear empty 지우기"],
];
function group(id) {
  if (
    [
      "pasteData",
      "open",
      "joinOpen",
      "reviewTable",
      "joinEdit",
      "compare",
      "extract",
      "rawView",
      "blank",
      "showEntry",
    ].includes(id)
  )
    return tr("Source", "원본");
  if (
    [
      "inspect",
      "findOutput",
      "printCards",
      "makeGuide",
      "expand",
      "download",
      "copy",
      "excel",
      "copyBook",
    ].includes(id)
  )
    return tr("Output", "결과");
  if (
    [
      "liveEdit",
      "teachOpen",
      "pieceOpen",
      "matchColumns",
      "toolMatch",
      "save",
      "load",
      "undo",
      "redo",
    ].includes(id)
  )
    return tr("Rules", "규칙");
  return tr("Studio", "스튜디오");
}
const plural = (n, s) => n.toLocaleString() + " " + s + (n === 1 ? "" : "s");
const set = (id, value) => ($(id).textContent = value);
const name = (id, value) => $(id).setAttribute("aria-label", value);
const label = (id, value) => ($(id).querySelector("span").textContent = value);
const pageSize = 32;
export function studioSearch({ get, select, launch }) {
  const dlg = $("commands"),
    q = $("query"),
    host = $("matches");
  const tabs = Array.from(dlg.querySelectorAll("[data-in]"));
  let revision = 0,
    mode = "actions",
    active = -1,
    choices = [],
    offset = 0;
  function clear() {
    choices = [];
    active = -1;
    host.replaceChildren();
    host.scrollTop = 0;
    q.removeAttribute("aria-activedescendant");
    $("cmdEmpty").hidden = true;
    set("cmdStatus", "");
  }
  function highlight(i, scroll) {
    if (!choices.length) return;
    const entry = choices[i];
    if (!entry || active === i) return;
    choices[active]?.item.setAttribute("aria-selected", "false");
    active = i;
    entry.item.setAttribute("aria-selected", "true");
    q.setAttribute("aria-activedescendant", entry.item.id);
    if (scroll) entry.item.scrollIntoView({ block: "nearest" });
  }
  function add(title, detail, badge, graphic, run, kind) {
    const index = choices.length;
    const item = el("div", "cmdOption");
    item.id = "cmdItem" + index;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", "false");
    item.dataset.kind = kind;
    const text = el("div", "cmdText");
    text.append(el("bdi", "cmdMain", title));
    if (detail) text.append(el("bdi", "cmdSub", detail));
    const glyph = el("span", "cmdIcon");
    if (kind !== "record") glyph.setAttribute("aria-hidden", "true");
    if (graphic) glyph.append(graphic);
    else glyph.textContent = "↗";
    item.append(glyph, text, el("span", "cmdType", badge));
    item.onpointermove = (e) => {
      if (e.pointerType === "mouse" && (e.movementX || e.movementY))
        highlight(index, false);
    };
    item.onmousedown = (e) => e.preventDefault();
    item.onclick = run;
    choices.push({ item, run });
    host.append(item);
  }
  function status(count) {
    $("cmdEmpty").hidden = !!count;
    set(
      "cmdEmpty",
      mode === "records"
        ? tr(
            "No matching rows. Try a value or # followed by a row number.",
            "일치하는 행이 없어요. 값이나 # 뒤에 행 번호를 입력하세요.",
          )
        : tr(
            "No match. Try a shorter word in English or Korean.",
            "검색 결과가 없어요. 한국어나 영어로 더 짧게 검색해 보세요.",
          ),
    );
    set(
      "cmdStatus",
      tr(plural(count, "result"), "검색 결과 " + count.toLocaleString() + "개"),
    );
    highlight(0, false);
  }
  function commands(query) {
    const words = query.split(/\s+/u);
    const list = [];
    for (const [id, en, ko, hints] of actions) {
      const button = $(id);
      if (!button || button.disabled || !button.getClientRects().length)
        continue;
      const corpus = fold(
        [en, ko, button.title, button.textContent, hints].join(" "),
      );
      if (!words.every((word) => corpus.includes(word))) continue;
      const starts = [en, ko].some((s) => fold(s).startsWith(query));
      const exact = [en, ko].some((s) => fold(s) === query);
      list.push({
        id,
        button,
        title: tr(en, ko),
        rank: exact ? 0 : starts ? 1 : 2,
      });
    }
    if (
      launch &&
      query &&
      words.every((w) =>
        fold(
          "Open a review request inbox file scan qr camera receive image 검토 요청 열기 받은 요청 파일 수신함 스캔 이미지 카메라 qr 읽기",
        ).includes(w),
      )
    )
      add(
        tr("Open a review request", "받은 검토 요청 열기"),
        "QR · JSON · HTML",
        tr("Action", "작업"),
        $("riPick").querySelector(".icon").cloneNode(true),
        () => {
          dlg.close();
          launch("inbox");
        },
        "action",
      );
    for (const { id, button, title } of list.sort((a, b) => a.rank - b.rank)) {
      const graphic = (
        id === "workButton"
          ? $("workHeading").querySelector(".icon")
          : Array.from(button.querySelectorAll(".icon")).find(
              (icon) => icon.getClientRects().length,
            )
      )?.cloneNode(true);
      const shortcut =
        id === "workButton"
          ? navigator.platform.includes("Mac")
            ? "⌘ S"
            : "Ctrl S"
          : id === "pasteData"
            ? $("pasteKeys").textContent
            : "";
      add(
        title,
        "",
        shortcut || group(id),
        graphic,
        () => {
          dlg.close();
          if (button.getClientRects().length && !button.disabled)
            button.click();
        },
        "action",
      );
    }
  }
  function examples(query) {
    const words = query.split(/\s+/u);
    for (const entry of starters) {
      if (query && !matchesExample(entry, words)) continue;
      const [id, en, ko, about, desc] = entry;
      add(
        tr(en, ko),
        tr(about, desc),
        tr("Example", "예시"),
        illustration(id),
        () => {
          dlg.close();
          launch(id);
        },
        "example",
      );
    }
  }
  async function records(term, id) {
    const { table, row } = get();
    if (!table?.rows.length) {
      $("cmdEmpty").hidden = false;
      set(
        "cmdEmpty",
        tr("Open a table to find a row.", "행을 검색하려면 표를 먼저 여세요."),
      );
      return;
    }
    const valid = () => revision === id && dlg.open && get().table === table;
    const hint = tr(
      "Search by value or jump to #42",
      "값 검색 또는 #42로 42행 이동",
    );
    set("cmdStatus", tr("Searching…", "검색 중…"));
    const found = term ? await findRecords(table, term, valid) : null;
    if (!valid()) return;
    const count = found ? found.length : table.rows.length;
    const number = (n) =>
      tr("Row " + (n + 1).toLocaleString(), (n + 1).toLocaleString() + "행");
    function paint() {
      clear();
      const end = Math.min(offset + pageSize, count);
      if (offset)
        add(
          tr("Previous matches", "이전 결과"),
          "",
          "↑",
          null,
          () => {
            offset -= pageSize;
            paint();
            q.focus();
          },
          "page",
        );
      for (let j = offset; j < end; j++) {
        const i = found ? found[j] : j;
        const info = describeRecord(table, i, term);
        const icon = el("span", null, number(i));
        const key = info.field;
        add(
          info.title || tr("Empty", "빈 값"),
          key + (info.detail ? " · " + info.detail : ""),
          i === row ? tr("Current", "현재") : "",
          icon,
          () => {
            if (!valid()) {
              refresh();
              return;
            }
            dlg.close();
            select(i, info.column);
          },
          "record",
        );
      }
      if (end < count)
        add(
          tr("More rows", "다음 행"),
          "",
          "↓",
          null,
          () => {
            offset += pageSize;
            paint();
            q.focus();
          },
          "page",
        );
      status(count);
      if (offset) highlight(1, true);
      if (count)
        set(
          "cmdStatus",
          (!term ? hint + " · " : "") +
            (offset + 1).toLocaleString() +
            "–" +
            end.toLocaleString() +
            " / " +
            count.toLocaleString(),
        );
    }
    paint();
  }
  function refresh() {
    const id = ++revision;
    offset = 0;
    clear();
    const value = q.value.trim();
    const auto = mode === "actions" && value.startsWith("@");
    const rows =
      mode === "records" ||
      auto ||
      (mode === "actions" && /^#\d+$/.test(fold(value)));
    for (const tab of tabs)
      tab.setAttribute(
        "aria-pressed",
        String(tab.dataset.in === (rows ? "records" : mode)),
      );
    $("cmdClear").hidden = !q.value;
    q.placeholder =
      mode === "records"
        ? tr("Find a value or jump to #42", "값 검색 또는 #42로 이동")
        : mode === "examples"
          ? tr("Find an example", "예시 검색")
          : launch
            ? tr("Search actions, examples or @rows", "명령, 예시, @행 검색")
            : tr("Search actions or @rows", "명령 또는 @행 검색");
    q.setAttribute("aria-label", q.placeholder);
    if (rows) return records(auto ? value.slice(1).trim() : value, id);
    const query = fold(value);
    if (mode === "actions") commands(query);
    if (launch && (mode === "examples" || query)) examples(query);
    status(choices.length);
  }
  for (const tab of tabs)
    tab.onclick = () => {
      if (
        mode === "actions" &&
        tab.dataset.in !== "records" &&
        /^#\d+$/.test(fold(q.value.trim()))
      )
        q.value = "";
      if (mode === "actions" && q.value.trimStart().startsWith("@"))
        q.value = q.value.trimStart().slice(1);
      mode = tab.dataset.in;
      refresh();
      q.focus();
    };
  $("cmdClear").onclick = () => {
    q.value = "";
    refresh();
    q.focus();
  };
  q.oninput = refresh;
  q.onkeydown = (e) => {
    if (
      e.isComposing ||
      e.keyCode === 229 ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey
    )
      return;
    const last = choices.length - 1;
    if (last < 0) return;
    if (e.key === "Enter") {
      e.preventDefault();
      choices[active]?.run();
      return;
    }
    let next;
    if (e.key === "ArrowDown") next = active === last ? 0 : active + 1;
    else if (e.key === "ArrowUp") next = active <= 0 ? last : active - 1;
    else if (e.key === "PageDown") next = Math.min(last, active + 6);
    else if (e.key === "PageUp") next = Math.max(0, active - 6);
    else return;
    e.preventDefault();
    highlight(next, true);
  };
  dlg.onclose = () => {
    if (dlg.open) return;
    revision++;
    q.value = "";
    clear();
  };
  $("palette").onclick = () => {
    mode = "actions";
    q.value = "";
    set("cmdTitle", tr("Search Studio", "스튜디오 검색"));
    dlg
      .querySelector(".cmdControls")
      .setAttribute("aria-label", tr("Search in", "검색 범위"));
    label("cmdFind", tr("All", "전체"));
    label("cmdExamples", tr("Examples", "예시"));
    label("cmdRows", tr("Rows", "행"));
    set("cmdMove", tr("Move", "이동"));
    set("cmdGo", tr("Open", "열기"));
    name("cmdClear", tr("Clear search", "검색 지우기"));
    name("matches", tr("Results", "검색 결과"));
    $("cmdExamples").hidden = !launch;
    dlg.showModal();
    refresh();
    q.focus({ preventScroll: true });
  };
}
