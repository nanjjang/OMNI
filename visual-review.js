import { inspectVisualEdit, segmentValues } from "./visual-rule.js";
import { cooperate } from "./steps.js";
import { tr } from "./locale.js";
import { jobMessage } from "./job.js";

import { differingParts, locate } from "./origins.js";

function markRange(el, value, spans) {
  if (!value || value.length > 200 || !spans.length) return el;
  el.replaceChildren();
  let cursor = 0;
  for (const [start, end] of spans) {
    if (start >= end) continue;
    const mark = document.createElement("mark");
    mark.textContent = value.slice(start, end);
    el.append(value.slice(cursor, start), mark);
    cursor = end;
  }
  el.append(value.slice(cursor));
  return el;
}
function pair(state, index, previous, value, unedited) {
  const { table, parts, index: chosen } = state;
  if (unedited) {
    const segments = segmentValues(parts, table, index);
    const { part, value: piece, source } = segments[chosen];
    const origin = part.key == null ? part.text : source;
    const spans =
      part.key == null
        ? []
        : origin.length <= 200
          ? locate(origin, part.steps)
          : [];
    const start = segments
      .slice(0, chosen)
      .reduce((p, s) => p + s.value.length, 0);
    return [
      markRange(cell(origin, "oldValue"), origin, spans),
      markRange(cell(value, "newValue"), value, [
        [start, start + piece.length],
      ]),
    ];
  }
  const before = cell(previous, "oldValue"),
    after = cell(value, "newValue");
  if (
    previous != null &&
    previous !== value &&
    Math.max(previous.length, value.length) <= 200
  ) {
    const diffs = differingParts([previous, value]);
    for (const [i, [prefix, part]] of diffs.entries()) {
      const content = i === 0 ? previous : value;
      if (part)
        markRange(i === 0 ? before : after, content, [
          [prefix.length, prefix.length + part.length],
        ]);
    }
  }
  return [before, after];
}
const $ = (id) => document.getElementById(id);
const n = (value) => value.toLocaleString();
const limit = 5;
function cell(value, cls) {
  const el = document.createElement("bdi");
  el.className = cls;
  el.textContent =
    value === null
      ? tr("Missing", "누락")
      : value === ""
        ? tr("Empty", "빈 값")
        : value.length > 200
          ? value.slice(0, 200) + "…"
          : value;
  return el;
}
export function visualReview({ select, get }) {
  let pending, controller, timer, onlyChanged, page;
  const issue = $("traceProblem"),
    title = $("traceSummary"),
    filter = $("traceFilter"),
    rows = $("traceRows"),
    foot = $("visualAdvice"),
    apply = $("traceApply");
  function clear() {
    clearTimeout(timer);
    controller?.abort();
    pending = null;
    apply.disabled = true;
    rows.replaceChildren();
    $("tracePages").hidden = $("traceReveal").hidden = filter.hidden = true;
    $("traceReveal").onclick = null;
    title.textContent = issue.textContent = foot.textContent = "";
  }
  function markSelection() {
    const { row } = get();
    for (const item of rows.querySelectorAll("button"))
      item.setAttribute("aria-pressed", String(+item.dataset.index === row));
  }
  function draw(restore = false) {
    const { table, parts, index: selected } = get();
    const original = pending.original;
    const part = parts[selected];
    rows.classList.toggle("beforeEdit", original);
    const { changed } = pending;
    const total = onlyChanged ? changed.length : table.rows.length;
    const start = page * limit,
      end = Math.min(start + limit, total);
    const values = pending.page(start, limit, onlyChanged);
    const header = document.createElement("div");
    header.className = "traceCaptions";
    header.append(
      cell("#", "traceNumber"),
      cell(
        original ? (part.key ?? tr("Text", "문구")) : tr("Before", "변경 전"),
        "",
      ),
      cell(original ? tr("Output", "결과") : tr("After", "변경 후"), ""),
    );
    rows.replaceChildren(
      header,
      ...values.map(({ index, previous, value }) => {
        const el = document.createElement("button");
        el.className = "impactLine";
        el.dataset.index = index;
        el.classList.toggle("different", value !== previous);
        el.append(
          cell(n(index + 1), "traceNumber"),
          ...pair(get(), index, previous, value, original),
        );
        el.onclick = () => select(index);
        return el;
      }),
    );
    markSelection();
    filter.hidden = !changed.length || changed.length === table.rows.length;
    filter.setAttribute("aria-pressed", String(onlyChanged));
    $("tracePagePrev").disabled = start === 0;
    $("tracePageNext").disabled = end === total;
    $("tracePages").hidden = total <= limit;
    $("tracePageLabel").textContent =
      n(start + 1) + "–" + n(end) + " / " + n(total);
    if (restore) filter.focus({ preventScroll: true });
  }
  filter.onclick = () => {
    onlyChanged = !onlyChanged;
    page = 0;
    draw(true);
  };
  $("tracePagePrev").onclick = () => {
    if (pending && page > 0) {
      page--;
      draw();
    }
  };
  $("tracePageNext").onclick = () => {
    if (pending) {
      page++;
      draw();
    }
  };
  function review(delay = 0) {
    clear();
    const { table, columns, column, parts } = get();
    const total = table.rows.length;
    controller = new AbortController();
    const { signal } = controller;
    title.textContent = tr("Checking every row…", "모든 행 확인 중…");
    timer = setTimeout(async () => {
      try {
        const result = await cooperate(
          inspectVisualEdit(table, columns, column, parts),
          signal,
          (done) => {
            title.textContent =
              tr("Checked ", "확인 중 · ") + n(done) + " / " + n(total);
          },
        );
        if (signal.aborted || !get()) return;
        const { planned, changed, blanks } = result;
        const edited = planned[column].template !== columns[column].template;
        pending = result;
        pending.original = !edited;
        onlyChanged = false;
        const focus = get().row;
        page = Math.floor(
          (changed.length && !changed.includes(focus) ? changed[0] : focus) /
            limit,
        );
        title.textContent = edited
          ? tr(
              n(changed.length) + " of " + n(total) + " rows change",
              n(total) + "행 중 " + n(changed.length) + "행 변경",
            )
          : tr(
              "Preview · " + n(total) + (total === 1 ? " row" : " rows"),
              "미리보기 · " + n(total) + "행",
            );
        const notes = [];
        if (!parts.some((p) => p.key != null))
          notes.push(
            tr(
              "Fixed text repeats on every row.",
              "모든 행에 같은 문구가 들어갑니다.",
            ),
          );
        if (blanks)
          notes.push(
            tr(
              n(blanks) + (blanks === 1 ? " blank result." : " blank results."),
              "빈 결과 " + n(blanks) + "개가 있습니다.",
            ),
          );
        if (edited && !changed.length)
          notes.push(
            tr(
              "The rule changes but this file gives the same values.",
              "규칙은 바뀌지만 현재 표의 결과는 같습니다.",
            ),
          );
        if (edited && (columns[column].teaching || columns[column].examples))
          notes.push(
            tr(
              "This clears the examples for this column.",
              "이 열에 입력한 예시는 초기화됩니다.",
            ),
          );
        foot.textContent =
          notes.join(" ") ||
          tr(
            "Your source stays unchanged.",
            "원본 데이터는 그대로 유지됩니다.",
          );
        draw();
        apply.disabled = !edited;
      } catch (error) {
        if (signal.aborted || !get()) return;
        pending = null;
        apply.disabled = true;
        title.textContent = tr("Check the rule", "규칙을 확인하세요");
        issue.textContent =
          error.step === undefined &&
          error.message.startsWith("Unknown operation:")
            ? tr(
                "Enter a valid step number or length. Zero is not a valid position.",
                "올바른 단계 번호나 길이를 입력하세요. 위치는 0으로 지정할 수 없습니다.",
              )
            : jobMessage(error);
        if (error.record && error.record <= total) {
          $("traceReveal").hidden = false;
          $("traceReveal").onclick = () => select(error.record - 1);
        }
        foot.textContent = tr(
          "No changes applied.",
          "아직 반영된 변경 사항이 없습니다.",
        );
      }
    }, delay);
  }
  return {
    clear,
    review,
    markSelection,
    follow(index) {
      if (!pending) return;
      const at = onlyChanged ? pending.changed.indexOf(index) : index;
      if (at >= 0 && Math.floor(at / limit) !== page) {
        page = Math.floor(at / limit);
        draw();
      }
    },
    refreshSample() {
      if (pending?.original) draw();
    },
    proposed: () => (apply.disabled ? null : pending?.planned),
  };
}
