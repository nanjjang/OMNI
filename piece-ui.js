import { tr } from "./locale.js";
import {
  compareChoices,
  expression,
  proposals,
  suggestedRanges,
} from "./piece.js";
import { blocks } from "./steps.js";
import { runJob, jobMessage } from "./job.js";

const $ = (id) => document.getElementById(id);
export function partLabel(choice) {
  if (choice.delimiter) {
    const sep =
      choice.delimiter === " "
        ? tr("space", "공백")
        : choice.delimiter === "\t"
          ? tr("tab", "탭")
          : "“" + choice.delimiter + "”";
    const left = choice.part > 0,
      n = Math.abs(choice.part);
    const suffix =
      n % 100 >= 11 && n % 100 <= 13
        ? "th"
        : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th";
    return (
      tr(
        n + suffix + (left ? " from left" : " from right") + " · " + sep,
        sep + " 기준 " + (left ? "앞에서 " : "뒤에서 ") + n + "번째",
      ) + (choice.trimmed ? tr(" · trim", " · 공백 제거") : "")
    );
  }
  if (choice.kind === "number")
    return tr("Number group ", "숫자 묶음 ") + choice.group;
  if (choice.kind === "word")
    return tr("Letter group ", "문자 묶음 ") + choice.group;
  if (choice.start)
    return (
      tr("Positions ", "글자 위치 ") +
      choice.start +
      "–" +
      (choice.start + choice.length - 1)
    );
  return tr("Entire cell", "셀 전체");
}
function node(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function valueNode(text) {
  const el = node(
    "code",
    text === null ? tr("No match", "일치 없음") : text || tr("Empty", "빈 값"),
  );
  if (text === null) el.className = "noPiece";
  if (text) el.title = text;
  return el;
}
function* check(table, column) {
  for (const block of blocks(table, [column]))
    yield block.offset + block.rows.length;
  return true;
}
export function piecePicker({ get, plan, apply, reveal }) {
  const dialog = $("pieceDialog"),
    box = $("pieceText"),
    overlay = $("pieceOverlay"),
    post = $("piecePost"),
    field = $("pieceField"),
    list = $("pieceChoices");
  let table,
    index,
    column,
    choices = [],
    chosen = 0,
    rows = [],
    from = 0,
    to = 0,
    busy = false,
    generation = 0;
  const selectedRule = () =>
    expression(table.keys[column], choices[chosen], post.value);
  function feedback(msg, error = null) {
    $("pieceFeedback").textContent = msg;
    $("pieceFeedback").classList.toggle("noPiece", !!error);
    $("pieceView").hidden = !error?.record;
    if (busy && error) $("pieceFeedback").scrollIntoView({ block: "center" });
    $("pieceView").onclick = () => {
      dialog.close();
      reveal(error.record - 1);
    };
  }
  function showPreview() {
    const value = selectedRule();
    $("pieceCode").textContent = value;
    $("pieceCount").textContent =
      rows.length + " / " + table.rows.length.toLocaleString();
    $("pieceList").replaceChildren(
      ...rows.map((r) => {
        const row = document.createElement("div");
        row.append(
          node("small", r.position + 1),
          valueNode(r.input),
          node("span", "→"),
          valueNode(r.values[chosen]),
        );
        return row;
      }),
    );
    const mismatch = rows.find((r) => r.values[chosen] === null);
    if (mismatch)
      feedback(
        tr("Missing part on row ", "해당 부분이 없는 행 · ") +
          (mismatch.position + 1),
        { record: mismatch.position + 1 },
      );
    else
      feedback(
        tr(
          "Check these examples. Applying checks every row.",
          "예시를 확인하세요. 적용할 때 모든 행을 검사해요.",
        ),
      );
  }
  function offer() {
    list.replaceChildren();
    $("pieceProof").hidden = !choices.length;
    $("pieceApply").disabled = !choices.length;
    $("pieceCompare").textContent = "";
    if (!choices.length) return;
    rows = compareChoices(table, column, index, choices, post.value);
    const compare = rows[1] || rows[0];
    $("pieceCompare").textContent =
      tr("Choose a rule · row ", "규칙별 결과 · ") +
      (compare.position + 1) +
      tr("", "행");
    const example = node("code", compare.input);
    example.title = compare.input;
    $("pieceCompare").append(example);
    choices.forEach((c, i) => {
      const label = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "pieceChoice";
      radio.value = c.step;
      radio.checked = chosen === i;
      radio.onchange = () => {
        chosen = i;
        showPreview();
      };
      label.append(
        radio,
        node("span", partLabel(c)),
        valueNode(compare.values[i]),
      );
      list.append(label);
    });
    showPreview();
  }
  function syncScroll() {
    overlay.scrollLeft = box.scrollLeft;
    overlay.scrollTop = box.scrollTop;
  }
  function mark(a, b) {
    if (a === from && b === to) return;
    from = a;
    to = b;
    const text = box.value;
    overlay.replaceChildren(
      text.slice(0, a),
      node("mark", text.slice(a, b)),
      text.slice(b),
    );
    syncScroll();
    for (const button of $("pieceTokens").children)
      button.setAttribute(
        "aria-pressed",
        String(
          Number(button.dataset.from) === from &&
            Number(button.dataset.to) === to,
        ),
      );
    choices = proposals(text, from, to);
    chosen = 0;
    offer();
    if (!choices.length)
      feedback(
        tr(
          "Select some text to see possible rules.",
          "텍스트를 선택하면 규칙 후보를 볼 수 있어요.",
        ),
      );
  }
  function select(a, b) {
    box.setSelectionRange(a, b);
    mark(a, b);
  }
  function readSelection() {
    if (dialog.open && !box.disabled && box.selectionStart !== box.selectionEnd)
      mark(box.selectionStart, box.selectionEnd);
  }
  box.onselect = box.onkeyup = box.onpointerup = readSelection;
  box.onscroll = syncScroll;
  post.onchange = offer;
  function setField(start) {
    column = field.selectedIndex;
    const text = table.rows[index][column];
    from = to = -1;
    $("pieceTokens").replaceChildren();
    box.disabled = !text || text.length > 8192 || /[\r\n]/.test(text);
    box.value = box.disabled ? "" : text;
    box.scrollLeft = 0;
    if (box.disabled) {
      mark(0, 0);
      feedback(
        tr(
          "Choose a nonempty single-line cell up to 8,192 characters.",
          "값이 있는 한 줄짜리 셀을 고르세요. 최대 8,192자까지 지원해요.",
        ),
      );
      return;
    }
    const ranges = suggestedRanges(text);
    for (const range of ranges) {
      const { from: a, to: b } = range;
      const btn = node("button", text.slice(a, b));
      btn.title = btn.textContent;
      btn.onclick = () => select(a, b);
      btn.dataset.from = a;
      btn.dataset.to = b;
      $("pieceTokens").append(btn);
    }
    const first = start ||
      ranges.find((x) => /^\p{N}+$/u.test(text.slice(x.from, x.to))) ||
      ranges[0] || { from: 0, to: text.length };
    select(first.from, first.to);
  }
  field.onchange = () => setField();
  $("pieceApply").onclick = async () => {
    if (busy || !choices.length) return;
    busy = true;
    const token = generation;
    try {
      const change = plan(
        selectedRule(),
        table.keys[column],
        $("pieceMode").value,
      );
      const result = await runJob(
        tr("Checking every row", "전체 행 확인 중"),
        table.rows.length,
        check(table, change.column),
        feedback,
      );
      if (!result || token !== generation || !dialog.open) return;
      if (table !== get().table)
        throw Error(
          tr(
            "Source changed. Open this panel again.",
            "원본이 바뀌었습니다. 창을 다시 열어주세요.",
          ),
        );
      dialog.close();
      apply(change);
    } catch (error) {
      feedback(jobMessage(error), error);
    } finally {
      busy = false;
    }
  };
  function open(start) {
    generation++;
    const state = get();
    if (!state.table) return;
    table = state.table;
    index = state.row;
    post.value = "";
    field.replaceChildren(
      ...table.keys.map((k, i) => new Option(k, String(i))),
    );
    field.selectedIndex =
      start?.column ??
      Math.max(
        0,
        table.rows[index].findIndex(
          (s) =>
            s &&
            s.length <= 8192 &&
            !/[\r\n]/.test(s) &&
            /[\s._:@\-/]/u.test(s),
        ),
      );
    $("pieceMode").value = state.empty ? "rule" : "new";
    $("pieceMode").querySelector('option[value="insert"]').disabled =
      state.unresolved;
    dialog.showModal();
    dialog.scrollTop = 0;
    setField(start);
  }
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    generation++;
    box.value = "";
    for (const el of [
      field,
      list,
      overlay,
      $("pieceTokens"),
      $("pieceList"),
      $("pieceCode"),
      $("pieceFeedback"),
    ])
      el.replaceChildren();
    table = null;
    rows = choices = [];
  });
  $("pieceOpen").onclick = () => open();
  return { open };
}
