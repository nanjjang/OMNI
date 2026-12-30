import { byId as $, el } from "./entry-fields.js";
import { tr } from "./locale.js";

const num = (n) => n.toLocaleString();
const fields = (n) =>
  tr(num(n) + (n === 1 ? " field" : " fields"), num(n) + "열");
const rows = (n) =>
  tr(num(n) + (n === 1 ? " record" : " records"), num(n) + "행");
const label = (id, str) => ($(id).querySelector("span").textContent = str);
const text = (id, str) => ($(id).textContent = str);

export function localFilename(title) {
  const part = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-")
    .slice(0, 75)
    .replace(/[ .]+$/, "");
  return "OMNI-" + (part || "Project") + ".omni.json";
}

export function projectNotice(snapshot) {
  $("workNotice").hidden = !snapshot;
  text(
    "workBefore",
    snapshot ? snapshot.title || tr("Untitled", "제목 없음") : "",
  );
  text(
    "workMessage",
    tr("Previous workspace in this tab", "이 탭에 남아 있는 이전 작업"),
  );
  label("workSwitch", tr("Switch back", "이전 작업 열기"));
  label("workForget", tr("Forget", "기록 지우기"));
  $("workForget").title = tr(
    "Remove the previous workspace from this tab",
    "이전 작업을 탭에서 지우기",
  );
}

// Do not silently truncate the list of fields that goes into the file.
// Paginate wide tables and show the values only when the owner asks.
function item(kind, title, description, keys, values, hint) {
  const details = el("details", "workItem");
  const head = el("summary");
  const badge = el("span", "workTag", kind);
  badge.setAttribute("aria-hidden", "true");
  const group = el("span", "workItemName");
  group.append(el("b", null, title), el("small", null, description));
  const arrow = el("span", "workChevron", "›");
  arrow.setAttribute("aria-hidden", "true");
  head.append(badge, group, arrow);
  const body = el("div", "workRows");
  details.append(head, body);
  let start = 0;
  function draw() {
    const step = 12;
    const list = el("dl");
    const top = el("div", "workRowHeading");
    top.append(el("small", null, hint));
    function move(amount, caption) {
      const button = el("button", null, caption);
      button.onclick = () => {
        start += amount;
        draw();
        head.focus({ preventScroll: true });
        head.scrollIntoView({ block: "nearest" });
      };
      top.append(button);
    }
    if (start) move(-step, tr("Previous", "이전"));
    if (start + step < keys.length) move(step, tr("Next", "다음"));
    for (let i = start; i < Math.min(start + step, keys.length); i++) {
      const key = el("dt", null, keys[i]);
      const value = el("dd", null, values[i] || tr("(empty)", "(빈 값)"));
      key.dir = value.dir = "auto";
      list.append(key, value);
    }
    body.replaceChildren(top, list);
  }
  details.ontoggle = () => {
    if (details.open) draw();
    else body.replaceChildren();
  };
  return details;
}

export function projectCard(state, incoming, hasPrior) {
  const left = state.left,
    ref = state.lookup && state.directory;
  const data = $("workContents");
  data.replaceChildren();
  const sheet = state.sheet;
  label(
    "workHeading",
    incoming
      ? tr("Open this project?", "이 프로젝트를 열까요?")
      : tr("Local workspace", "내 작업 공간"),
  );
  label("workChoose", tr("Open project", "프로젝트 열기"));
  label("workCancel", tr("Cancel", "취소"));
  label("workConfirm", tr("Save project", "프로젝트 저장"));
  label("workResume", tr("Open project", "프로젝트 열기"));
  $("workConfirm").hidden = $("workChoose").hidden = incoming;
  $("workResume").hidden = !incoming;
  $("workName").value = state.title;
  $("workName").readOnly = incoming;
  text(
    "workNameLabel",
    incoming
      ? tr("Project to open", "열 프로젝트")
      : tr("Project name", "프로젝트 이름"),
  );
  text("workFilename", incoming ? state.filename : localFilename(state.title));
  const describe = (t) => rows(t.rows.length) + " · " + fields(t.keys.length);
  if (left) {
    data.append(
      item(
        "01",
        tr("Source", "원본 표") + (sheet ? " · " + sheet : ""),
        describe(left),
        left.keys,
        left.rows[state.row],
        tr(
          "Preview of record " + num(state.row + 1),
          num(state.row + 1) + "번째 기록 미리보기",
        ),
      ),
    );
  }
  if (ref) {
    data.append(
      item(
        "02",
        tr("Reference", "참조 표") + " · " + ref.name,
        describe(ref.table),
        ref.table.keys,
        ref.table.rows[0],
        tr("Preview of the first record", "첫 번째 기록 미리보기"),
      ),
    );
  }
  const passthrough = state.spec.length === 1 && !state.spec[0].template;
  const rules = state.spec;
  data.append(
    item(
      "{ }",
      tr("Rules", "규칙"),
      passthrough
        ? tr("Keep every field", "모든 열 유지")
        : fields(rules.length) + " · " + state.format.toUpperCase(),
      rules.map((c) => c.name),
      rules.map((c) =>
        passthrough ? tr("Original values", "원래 값") : c.template,
      ),
      tr("Current templates", "현재 규칙"),
    ),
  );
  if (state.preview) {
    data.append(
      item(
        "→",
        tr("Replayed result", "다시 실행한 결과"),
        fields(state.keys.length) + " · " + state.format.toUpperCase(),
        state.keys,
        state.preview,
        tr(
          "Preview of record " + num(state.row + 1),
          num(state.row + 1) + "번째 기록 미리보기",
        ),
      ),
    );
  }
  $("workAttach").hidden = !sheet;
  label("workConnect", tr("Reconnect", "다시 연결"));
  $("workConnect").hidden = incoming || !!state.book;
  text(
    "workAttachment",
    !sheet
      ? ""
      : incoming || state.book
        ? tr(
            "Only the sheet values travel. To fill a formatted copy, reconnect the original workbook after opening.",
            "시트 값만 저장해요. 서식을 유지한 사본을 만들려면 연 뒤 원본 엑셀을 다시 연결하세요.",
          )
        : tr(
            "Reconnect the original workbook to fill a formatted copy. Its data must still match.",
            "서식 있는 사본을 만들려면 값이 일치하는 원본 엑셀을 다시 연결하세요.",
          ),
  );
  label(
    "workWarning",
    tr(
      "This file contains the full source, rules and any linked reference in plain text. Keep it private. History and original workbook files stay out.",
      "원문과 규칙, 연결된 참조 표 전체가 평문으로 들어가요. 개인용으로 보관하세요. 변경 기록과 엑셀 원본 파일은 들어가지 않아요.",
    ),
  );
  $("workSlot").hidden = incoming;
  text("workSlotTitle", tr("Snapshot in this tab", "현재 탭에 임시 보관"));
  text(
    "workSlotHelp",
    hasPrior
      ? tr(
          "Replace the previous snapshot with this version. Closing this tab clears it.",
          "이 버전으로 이전 기록을 교체해요. 탭을 닫으면 사라져요.",
        )
      : tr(
          "Keep one version while you edit. Opening another file or clearing input replaces it.",
          "고치는 동안 한 버전을 남겨요. 새 파일을 열거나 입력을 지우면 교체돼요.",
        ),
  );
  label(
    "workRemember",
    hasPrior
      ? tr("Replace snapshot", "기록 교체")
      : tr("Take snapshot", "임시 보관"),
  );
  $("workRemember").disabled = !state.raw;
  text(
    "workMeta",
    incoming
      ? tr("Check the fields before opening.", "열기 전에 항목을 확인하세요.")
      : left
        ? tr("Download a file to this device", "기기에 파일로 저장")
        : tr("Start with a table", "표를 먼저 여세요"),
  );
  $("workBody").scrollTop = 0;
}
