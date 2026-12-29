import { liveMap } from "./live-map.js";
import {
  splitRule,
  segmentText,
  segmentValues,
  maxSegments,
} from "./visual-rule.js";
import {
  setPager,
  showSegments,
  original,
  operationEditor,
  showStepValues,
} from "./visual-controls.js";
import { visualReview } from "./visual-review.js";
import { tr } from "./locale.js";
import { jobMessage } from "./job.js";

const $ = (id) => document.getElementById(id);
const position = (parts, index) =>
  index ??
  Math.max(
    0,
    parts.findIndex((p) => p.key != null),
  );
const narrow = (text, max = 70) =>
  text.length > max ? text.slice(0, max) + "…" : text;
function showSelected(button, focus) {
  if (!button) return;
  const parent = button.parentElement;
  const item = button.getBoundingClientRect(),
    view = parent.getBoundingClientRect();
  if (item.right > view.right || item.left < view.left)
    parent.scrollLeft += item.left - view.left - (view.width - item.width) / 2;
  if (item.bottom > view.bottom || item.top < view.top)
    parent.scrollTop += item.top - view.top - (view.height - item.height) / 2;
  if (focus) button.focus({ preventScroll: true });
}

export function visualEditor({ get, apply, navigate, editCell }) {
  const map = liveMap({ editCell });
  let state;
  const dialog = $("visual"),
    editor = $("traceSource"),
    literal = $("traceLiteral");
  const review = visualReview({ get: () => state, select });
  const field = () => state.parts[state.index];
  function segs({ table, row, parts }) {
    return segmentValues(parts, table, row);
  }
  function renderStrip(focus = false) {
    const { row, table, index, parts } = state;
    const values = segs(state);
    const buttons = showSegments($("traceParts"), values, index, (i) => {
      state.index = i;
      display(true);
      review.refreshSample();
    });
    showSelected(buttons[index], focus);
    setPager("trace", row, table.rows.length);
    $("traceLeft").disabled = !index;
    $("traceRight").disabled = index === parts.length - 1;
    $("traceRemove").disabled = parts.length === 1;
    $("traceField").disabled = $("traceText").disabled =
      parts.length >= maxSegments;
    $("traceCode").textContent = parts.map(segmentText).join("");
    $("traceFull").textContent = values.some((s) => s.error)
      ? tr("Review the selected row.", "선택한 행을 확인하세요.")
      : narrow(values.map((s) => narrow(s.value, 16000)).join(""), 16000);
    $("visualRestore").disabled =
      $("traceCode").textContent === state.columns[state.column].template &&
      JSON.stringify(state.parts) === state.saved;
    const part = field();
    if (part.key != null) {
      const { source } = values[index];
      $("traceSourceTag").textContent =
        tr("Original · row ", "원본 · ") +
        (row + 1).toLocaleString() +
        tr("", "행");
      original(source, part.steps);
      showStepValues(values[index]);
    }
  }
  function display(focus = false) {
    const { table, row } = state;
    const part = field();
    const fixed = part.key == null;
    $("traceFieldPanel").hidden = fixed;
    $("traceTextPanel").hidden = !fixed;
    if (fixed) {
      literal.value = part.text;
      literal.style.height = "";
    } else {
      editor.replaceChildren(
        ...table.keys.map(
          (key, i) =>
            new Option(
              key + "  ·  " + narrow(table.rows[row][i] || "—", 46),
              key,
            ),
        ),
      );
      editor.value = part.key;
      editSteps();
    }
    renderStrip(focus);
    review.markSelection();
  }
  function editSteps(focus) {
    operationEditor(
      field(),
      (next) => {
        if (next != null) editSteps(next);
        renderStrip();
        review.review(next == null ? 100 : 0);
      },
      focus,
    );
  }
  function select(row) {
    if (!state || row < 0 || row >= state.table.rows.length) return;
    state.row = row;
    display();
    review.follow(row);
    if (matchMedia("(max-width:780px)").matches) dialog.scrollTop = 0;
  }
  function restore(index) {
    state.parts = JSON.parse(state.saved);
    state.index = position(state.parts, index);
    state.row = state.initial;
    display();
    review.review();
  }
  function change(parts, index, focus) {
    state.parts = parts;
    state.index = index;
    display();
    review.review();
    focus?.focus({ preventScroll: true });
  }
  $("visualRestore").onclick = () => restore();
  $("tracePrevious").onclick = () => select(state.row - 1);
  $("traceNext").onclick = () => select(state.row + 1);
  $("livePrevious").onclick = () => navigate(-1);
  $("liveNext").onclick = () => navigate(1);
  $("traceField").onclick = () => {
    const { table, parts, index } = state;
    const next = parts.slice();
    const key =
      table.keys.find((key) => !parts.some((p) => p.key === key)) ||
      table.keys[0];
    next.splice(index + 1, 0, { key, steps: [] });
    change(next, index + 1, editor);
  };
  $("traceText").onclick = () => {
    const next = state.parts.slice(),
      index = state.index + 1;
    next.splice(index, 0, { text: "" });
    change(next, index, literal);
  };
  $("traceRemove").onclick = () => {
    const next = state.parts.slice(),
      index = state.index;
    if (next.length <= 1) return;
    next.splice(index, 1);
    change(next, Math.min(index, next.length - 1));
  };
  const strip = $("traceParts");
  function moveTo(from, to) {
    if (!state || !state.parts[from] || !state.parts[to] || from === to) return;
    const next = state.parts.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    change(next, to);
    showSelected(strip.children[to], true);
  }
  strip.onkeydown = (event) => {
    const item = event.target.closest(".tracePiece");
    if (!item || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const at = +item.dataset.part;
    const index = {
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      Home: 0,
      End: state.parts.length - 1,
    }[event.key];
    if (index == null) return;
    event.preventDefault();
    if (!state.parts[index]) return;
    if (event.altKey) moveTo(at, index);
    else {
      state.index = index;
      display(true);
      review.refreshSample();
    }
  };
  // Carry only the position of this part while dragging in the editor.
  // Dropping onto another app must not transmit any source data.
  let dragging = null;
  function clearDrag() {
    dragging = null;
    for (const element of strip.children) delete element.dataset.drop;
  }
  strip.ondragstart = (event) => {
    const item = event.target.closest(".tracePiece");
    if (!item) return;
    dragging = Number(item.dataset.part);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("application/x-omni-position", String(dragging));
  };
  strip.ondragover = (event) => {
    if (dragging == null) return;
    const over = event.target.closest(".tracePiece");
    if (!over) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    for (const element of strip.children)
      if (element !== over) delete element.dataset.drop;
    const at = +over.dataset.part;
    if (at !== dragging) over.dataset.drop = at > dragging ? "right" : "left";
  };
  strip.ondrop = (event) => {
    if (dragging == null) return;
    event.preventDefault();
    const target = event.target.closest(".tracePiece");
    const from = dragging;
    clearDrag();
    if (target) moveTo(from, Number(target.dataset.part));
  };
  strip.ondragend = clearDrag;
  function move(delta) {
    moveTo(state.index, state.index + delta);
  }
  $("traceLeft").onclick = () => move(-1);
  $("traceRight").onclick = () => move(1);
  $("stepAdd").onclick = () => {
    const { steps } = field();
    if (steps.length >= 5) return;
    steps.push("raw");
    editSteps(steps.length - 1);
    renderStrip();
    review.review();
  };
  editor.onchange = () => {
    field().key = editor.value;
    renderStrip();
    review.review();
  };
  literal.oninput = () => {
    field().text = literal.value;
    renderStrip();
    review.review(100);
  };
  function punctuation() {
    const examples = [
      [" · ", "·"],
      [" / ", "/"],
      [" — ", "—"],
      [" → ", "→"],
      [" ", tr("Space", "공백")],
      ["\n", tr("New line", "줄 바꿈")],
    ];
    $("tracePunctuation").replaceChildren(
      ...examples.map(([value, text]) => {
        const button = document.createElement("button");
        button.textContent = text;
        button.onclick = () => {
          literal.value = value;
          literal.oninput();
          literal.focus({ preventScroll: true });
          literal.select();
        };
        return button;
      }),
    );
  }
  function open(column, row, index) {
    if (dialog.open || document.body.classList.contains("runner")) return;
    const { table, columns, spec, active, row: current } = get();
    if (!table || !columns?.length || table.keys.length > 100) return;
    column ??= active;
    row ??= current;
    if (!columns[column] || !table.rows[row]) return;
    let parts;
    try {
      parts = splitRule(columns[column].template);
    } catch (error) {
      $("liveHint").textContent = jobMessage(error);
      return;
    }
    if (index != null && !parts[index]) return;
    state = {
      table,
      spec,
      columns: structuredClone(columns),
      row,
      column,
      initial: row,
      saved: JSON.stringify(parts),
    };
    $("visualName").textContent = columns[column].name;
    $("traceDetails").open = false;
    punctuation();
    dialog.showModal();
    restore(index);
    dialog.scrollTop = 0;
    $("traceParts").scrollLeft = 0;
    showSelected($("traceParts").children[state.index], true);
  }
  $("traceApply").onclick = () => {
    const planned = review.proposed();
    if (
      !state ||
      !planned ||
      get().table !== state.table ||
      get().spec !== state.spec
    )
      return;
    const { column, row } = state;
    dialog.close();
    apply(planned, column, row);
  };
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    clearDrag();
    review.clear();
    editor.replaceChildren();
    for (const id of [
      "traceOrigin",
      "traceSteps",
      "traceParts",
      "visualName",
      "traceCode",
      "traceFull",
      "traceSourceTag",
    ])
      $(id)?.replaceChildren();
    literal.value = "";
    state = null;
  });
  $("liveEdit").onclick = () => {
    const { table, valid } = get();
    if (!table) {
      $("open").click();
      return;
    }
    if (!valid) {
      $("rule").focus();
      return;
    }
    open();
  };
  const output = $("out");
  output.addEventListener("click", (event) => {
    const item = event.target.closest("[data-segment]");
    if (
      !item ||
      !window.getSelection()?.isCollapsed ||
      event.detail > 1 ||
      !get().valid
    )
      return;
    const { column, record, segment } = item.dataset;
    open(+column, +record, +segment);
  });

  function refresh() {
    const { table, columns, active, row, valid, sourceWidth } = get();
    map.clear();
    const pane = $("liveValue");
    const edit = $("liveEdit");
    const hint = $("liveHint");
    const heading = $("liveColumn");
    setPager("live", row, table?.rows.length ?? 0);
    pane.replaceChildren();
    pane.scrollTop = 0;
    heading.textContent = "";
    edit.disabled = false;
    function label(text) {
      edit.lastChild.textContent = text;
    }
    label(tr("Edit visually", "결과 직접 편집"));
    if (!table || !valid) {
      const empty = !$("raw").value.trim();
      heading.textContent = empty ? "OMNI" : tr("Review", "확인");
      pane.textContent = empty
        ? tr("Start with a table", "표로 시작하세요")
        : tr("Check your input", "입력 내용을 확인하세요");
      hint.textContent = empty
        ? tr("CSV, Excel or JSON", "CSV, 엑셀 또는 JSON")
        : narrow($("out").textContent, 96);
      label(!table ? tr("Import", "파일 열기") : tr("Edit rule", "규칙 편집"));
      return;
    }
    const column = columns[active];
    heading.textContent = column.name;
    try {
      const parts = splitRule(column.template);
      if (table.keys.length > 100)
        throw Object.assign(
          Error("Use the rule box for more than 100 columns."),
          { ko: "100열이 넘는 표는 규칙 입력란에서 편집하세요." },
        );
      const values = segmentValues(parts, table, row);
      showSegments(pane, values, -1, (i) => open(active, row, i), true);
      map.display(values, sourceWidth);
      pane.scrollLeft = 0;
      hint.textContent = tr(
        "Select a value to edit it.",
        "값을 눌러 바로 편집하세요.",
      );
    } catch (error) {
      pane.textContent = narrow($("example").value || column.name, 100);
      hint.textContent = jobMessage(error);
      edit.disabled = true;
    }
  }
  return { refresh, open };
}
