import { pattern, extract, suggest } from "./extract.js";
import { tr } from "./locale.js";
import Papa from "papaparse";
import { read } from "./engine.js";
const $ = (id) => document.getElementById(id);
export function extraction(apply) {
  let spans = [],
    data,
    sample = "";
  const field = $("selectionLine");
  const text = $("lines");
  const backdrop = $("highlightLine");
  field.onscroll = () => {
    backdrop.scrollLeft = field.scrollLeft;
  };
  function display() {
    let last = 0;
    backdrop.replaceChildren();
    for (const span of spans) {
      backdrop.append(sample.slice(last, span.start));
      const mark = document.createElement("mark");
      mark.textContent = sample.slice(span.start, span.end);
      backdrop.append(mark);
      last = span.end;
    }
    backdrop.append(sample.slice(last));
    field.onscroll();
    $("lineTags").replaceChildren();
    $("linePreview").replaceChildren();
    $("useRows").disabled = true;
    data = null;
    for (const [i, span] of spans.entries()) {
      const group = document.createElement("div"),
        label = document.createElement("label"),
        name = document.createElement("input"),
        remove = document.createElement("button");
      label.textContent = sample.slice(span.start, span.end);
      name.value = span.name;
      name.oninput = () => {
        span.name = name.value;
        update();
      };
      label.append(name);
      remove.textContent = "×";
      remove.setAttribute(
        "aria-label",
        tr("Remove field ", "필드 삭제 ") + (i + 1),
      );
      remove.onclick = () => {
        spans.splice(i, 1);
        display();
      };
      group.append(label, remove);
      $("lineTags").append(group);
    }
    update();
  }
  function update() {
    data = null;
    $("useRows").disabled = true;
    $("linePreview").replaceChildren();
    const status = $("lineStatus");
    const problems = $("problemLines");
    problems.replaceChildren();
    status.classList.remove("error");
    if (text.value.length > 2_000_000) {
      status.textContent = tr(
        "Use up to 2 million characters.",
        "200만 자까지 사용할 수 있습니다.",
      );
      return;
    }
    if (!spans.length) {
      status.textContent = tr(
        "Select every part that changes in the sample.",
        "예시에서 바뀌는 부분을 각각 선택하세요.",
      );
      return;
    }
    try {
      const rule = pattern(sample, spans);
      data = extract(text.value, rule);
      const { keys, rows, issues } = data;
      if (issues.length) {
        status.classList.add("error");
        status.textContent = tr(
          issues.length + " to review · Select a line to fix it",
          issues.length + "개 오류 · 줄 번호를 눌러 수정하세요",
        );
        for (const issue of issues.slice(0, 5)) {
          const jump = document.createElement("button");
          jump.textContent =
            "#" +
            issue.line +
            " " +
            (issue.reason === "ambiguous"
              ? tr("Ambiguous", "구분 모호")
              : tr("No match", "형식 불일치"));
          jump.onclick = () => {
            const lines = text.value.split("\n");
            const start = lines
              .slice(0, issue.line - 1)
              .reduce((n, v) => n + v.length + 1, 0);
            text.focus();
            text.setSelectionRange(start, start + lines[issue.line - 1].length);
            text.scrollTop =
              (issue.line - 0.5) *
                parseFloat(getComputedStyle(text).lineHeight) -
              text.clientHeight / 2;
          };
          problems.append(jump);
        }
      } else
        status.textContent = tr(
          rows.length + " lines matched · " + keys.length + " fields",
          rows.length + "개 행 일치 · " + keys.length + "개 열",
        );
      const view = document.createElement("table");
      const head = view.createTHead().insertRow();
      for (const key of keys) {
        const th = document.createElement("th");
        th.textContent = key;
        head.append(th);
      }
      const body = view.createTBody();
      for (const row of rows.slice(0, 30)) {
        const line = body.insertRow();
        for (const value of row) line.insertCell().textContent = value;
      }
      $("linePreview").append(view);
      $("useRows").disabled = !!issues.length || !rows.length;
    } catch (e) {
      status.textContent = e.message;
    }
  }
  function reset() {
    if (text.value.length > 2_000_000) {
      update();
      return;
    }
    const next = text.value.match(/^[^\n]*\S[^\n]*$/m)?.[0] || "";
    if (next !== sample) {
      sample = next;
      field.value = sample;
      spans = suggest(sample);
      display();
    } else update();
  }
  $("extract").onclick = () => {
    if (!text.value) {
      text.value = tr(
        "Order=001 | Item=Cedar Lamp | Qty=12\nOrder=002 | Item=Cloud Chair | Qty=8\nOrder=003 | Item=Wave Desk | Qty=21",
        "주문=001 | 상품=무선 키보드 | 수량=12\n주문=002 | 상품=스피커 | 수량=8\n주문=003 | 상품=마우스 | 수량=21",
      );
      reset();
    }
    display();
    $("extractDialog").showModal();
    text.select();
  };
  text.oninput = reset;
  $("mark").onclick = () => {
    const start = field.selectionStart,
      end = field.selectionEnd;
    if (start === end) {
      $("lineStatus").textContent = tr(
        "Select text in the sample first.",
        "예시에서 텍스트를 선택하세요.",
      );
      field.focus();
      return;
    }
    let id = spans.length + 1;
    while (spans.some((s) => s.name === tr("Field ", "열 ") + id)) id++;
    const next = { start, end, name: tr("Field ", "열 ") + id };
    const proposed = spans.concat(next);
    try {
      pattern(sample, proposed);
    } catch (e) {
      $("lineStatus").textContent = e.message;
      return;
    }
    spans = proposed.sort((a, b) => a.start - b.start);
    display();
  };
  $("unmark").onclick = () => {
    spans = [];
    display();
  };
  $("useRows").onclick = () => {
    if (!data || data.issues.length || !data.rows.length) return;
    try {
      const csv = Papa.unparse([data.keys, ...data.rows], {
        quotes: true,
        newline: "\n",
      });
      const parsed = read(csv);
      if (
        parsed.rows.length !== data.rows.length ||
        parsed.rows.some((row, i) => row.some((v, j) => v !== data.rows[i][j]))
      )
        throw Error(
          tr(
            "Empty records cannot be preserved. Check source lines.",
            "값이 비어 있는 행이 있습니다. 원본을 확인하세요.",
          ),
        );
      if (apply(csv)) $("extractDialog").close();
    } catch (e) {
      $("lineStatus").textContent = e.message;
    }
  };
}
