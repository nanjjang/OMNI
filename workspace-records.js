import { action, byId as $, el } from "./entry-fields.js";
import { tr } from "./locale.js";

const num = (n) => n.toLocaleString();
const count = (i, total) => num(i + 1) + " / " + num(total);

// This view belongs to the staged file. Changing the selection must never
// move the cursor or replace a value in the open editor behind the dialog.
export function inspectRecords(state, host) {
  const { left, directory: ref, spec } = state;
  let tab = "result",
    offset = 0;
  const saved = state.row,
    total = left.rows.length;
  const root = el("div", "recordPreview");
  const top = el("div", "recordTop");
  const picker = el("div", "recordPicker");
  const setRow = (to) => {
    if (!Number.isSafeInteger(to) || to < 0 || to >= total) {
      row.value = state.row + 1;
      return;
    }
    state.row = to;
    draw();
  };
  const prev = action("recordArrow", "‹", () => setRow(state.row - 1));
  const next = action("recordArrow", "›", () => setRow(state.row + 1));
  prev.id = "workPrev";
  next.id = "workNext";
  prev.setAttribute("aria-label", tr("Previous record", "이전 기록"));
  next.setAttribute("aria-label", tr("Next record", "다음 기록"));
  const row = el("input");
  row.id = "workRow";
  row.type = "text";
  row.inputMode = "numeric";
  row.autocomplete = "off";
  row.maxLength = 12;
  row.setAttribute("aria-label", tr("Start at record", "시작할 기록"));
  row.style.width = Math.max(2, String(total).length) + 1.5 + "ch";
  const commit = () =>
    setRow(/^\d+$/.test(row.value.trim()) ? Number(row.value) - 1 : -1);
  row.onchange = commit;
  row.onfocus = () => row.select();
  row.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
      row.select();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      setRow(state.row + (e.key === "ArrowUp" ? 1 : -1));
      row.select();
    }
  };
  const reset = action("recordHome", "", () => {
    setRow(saved);
    row.focus({ preventScroll: true });
  });
  reset.id = "workSaved";
  const at = el("div", "recordPosition");
  at.append(row, el("span", null, "/ " + num(total)));
  picker.append(prev, at, next);
  top.append(reset, picker);
  const tabs = el("div", "recordTabs");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", tr("Inspect project", "프로젝트 미리보기"));
  const choices = [
    ["result", tr("Result", "결과")],
    ["source", tr("Source", "원본")],
    ...(ref ? [["reference", tr("Reference", "참조")]] : []),
    ["rules", tr("Rules", "규칙")],
  ];
  for (const [id, label] of choices) {
    const button = action("", label, () => {
      tab = id;
      offset = 0;
      draw();
    });
    button.dataset.record = id;
    tabs.append(button);
  }
  const caption = el("div", "recordCaption");
  caption.setAttribute("role", "status");
  const fields = el("dl", "recordFields");
  const cols = el("div", "recordColumns");
  const previousFields = action("", tr("Previous fields", "이전 열"), () => {
    offset -= 10;
    draw();
    (previousFields.disabled ? nextFields : previousFields).focus({
      preventScroll: true,
    });
  });
  const nextFields = action("", tr("More fields", "다음 열"), () => {
    offset += 10;
    draw();
    (nextFields.disabled ? previousFields : nextFields).focus({
      preventScroll: true,
    });
  });
  const position = el("span");
  cols.append(previousFields, position, nextFields);
  root.append(top, tabs, caption, fields, cols);
  host.append(root);

  function draw() {
    const i = state.row;
    prev.disabled = i === 0;
    next.disabled = i === total - 1;
    row.value = i + 1;
    reset.disabled = i === saved;
    reset.textContent = reset.disabled
      ? tr("Saved position", "저장한 위치")
      : tr("Back to " + num(saved + 1), num(saved + 1) + "행으로");
    $("workResume").querySelector("span").textContent =
      i === saved
        ? tr("Open project", "프로젝트 열기")
        : tr("Open at " + num(i + 1), num(i + 1) + "행에서 열기");
    for (const b of tabs.children)
      b.setAttribute("aria-pressed", String(tab === b.dataset.record));
    let keys, values, title;
    const snapshot = state.record(i);
    switch (tab) {
      case "source":
        keys = left.keys;
        values = left.rows[i];
        title = (state.sheet || tr("Source", "원본")) + " · " + count(i, total);
        break;
      case "reference": {
        const hit = snapshot.reference;
        keys = ref.table.keys;
        values = ref.table.rows[hit];
        title =
          ref.name +
          " · " +
          (hit < 0
            ? tr("No match", "일치 없음")
            : count(hit, ref.table.rows.length));
        break;
      }
      case "rules": {
        const pass = spec.length === 1 && !spec[0].template;
        keys = pass ? state.keys : spec.map((s) => s.name);
        values = pass
          ? state.keys.map(() => tr("Keep as is", "원래 값"))
          : spec.map((s) => s.template);
        title = tr("Templates", "규칙") + " · " + state.format.toUpperCase();
        break;
      }
      default:
        keys = state.keys;
        values = snapshot.values;
        title =
          tr("Record " + num(i + 1), num(i + 1) + "번째 기록") +
          " · " +
          state.format.toUpperCase();
    }
    const n = keys.length;
    caption.textContent =
      title +
      " · " +
      tr(num(n) + (n === 1 ? " field" : " fields"), num(n) + "열");
    fields.replaceChildren();
    fields.classList.toggle("recordRules", tab === "rules");
    fields.hidden = !values;
    cols.hidden = !values || n <= 10;
    if (!values) {
      caption.textContent += tr(
        ". Linked fields stay blank.",
        ". 연결된 칸을 비워 둬요.",
      );
      return;
    }
    for (let j = offset; j < Math.min(n, offset + 10); j++) {
      const pair = el("div", "recordPair");
      const label = el("dt", null, keys[j]);
      const value = el(
        "dd",
        values[j] === "" ? "recordEmpty" : null,
        values[j] || tr("(empty)", "(빈 값)"),
      );
      label.dir = value.dir = "auto";
      pair.append(label, value);
      fields.append(pair);
    }
    if (!cols.hidden) {
      previousFields.disabled = offset === 0;
      nextFields.disabled = offset + 10 >= n;
      position.textContent =
        num(offset + 1) + "–" + num(Math.min(n, offset + 10)) + " / " + num(n);
    }
  }
  draw();
}
