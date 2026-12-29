import { tr } from "./locale.js";
import { operation, separators } from "./operations.js";
import { locate } from "./origins.js";
const $ = (id) => document.getElementById(id);
const node = (tag, className, text) => {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
};
const short = (text, limit = 100) =>
  text.length > limit ? text.slice(0, limit) + "…" : text;
const kinds = [
  ["raw", "Original", "그대로"],
  ["upper", "Uppercase", "대문자"],
  ["lower", "Lowercase", "소문자"],
  ["trim", "Trim spaces", "양쪽 공백 지우기"],
  ["first", "First word", "첫 단어"],
  ["last", "Last word", "마지막 단어"],
  ["digits", "All digits", "숫자만"],
  ["part", "Split by separator", "구분자로 나누기"],
  ["number", "Number group", "숫자 묶음"],
  ["word", "Word group", "글자 묶음"],
  ["take", "Character range", "글자 위치"],
  ["user", "Before @", "@ 앞부분"],
  ["domain", "After @", "@ 뒷부분"],
  ["slug", "URL slug", "주소용 문구"],
  ["url", "URL encode", "URL 인코딩"],
];
export function stepName(step) {
  const [kind, a, ...args] = step.split(":");
  const b = args.join(":");
  const entry = kinds.find((k) => k[0] === kind);
  const title = entry ? tr(entry[1], entry[2]) : kind;
  if (kind === "part") {
    const separator = decodeURIComponent(b);
    return (
      tr("Part " + a + " · split on ", "부분 " + a + " · 구분자 ") +
      (separator === " "
        ? tr("space", "공백")
        : separator === "\t"
          ? tr("tab", "탭")
          : separator)
    );
  }
  if (kind === "take")
    return title + " · " + a + "–" + (Number(a) + Number(b) - 1);
  return title + (a ? " · " + a : "");
}
export function setPager(prefix, at, total) {
  $(prefix + "Count").textContent = total
    ? (at + 1).toLocaleString() + " / " + total.toLocaleString()
    : "—";
  $(prefix + "Previous").disabled = !at || !total;
  $(prefix + "Next").disabled = at + 1 >= total;
}

function visible(value, limit) {
  if (value === "") return tr("Empty", "빈 값");
  if (!value.trim())
    return short(
      value.replaceAll(" ", "·").replaceAll("\n", "↵").replaceAll("\t", "⇥"),
      limit,
    );
  return short(value, limit);
}

// Keep each field's color stable between preview, composer, source and text
// output. Data is always inserted as text, including URL and HTML examples.
export function showSegments(
  target,
  segments,
  selected,
  choose,
  compact = false,
) {
  const buttons = segments.map(({ part, value, error, field }, index) => {
    const item = document.createElement("button");
    const fixed = part.key == null;
    const label = fixed ? tr("Text", "문구") : part.key;
    const display = error
      ? tr("Missing", "누락")
      : visible(value, compact ? 56 : 100);
    item.className =
      "tracePiece" +
      (fixed ? " literal" : " tone" + (field % 5)) +
      (error ? " traceMissing" : "");
    item.dataset.part = index;
    if (field != null) item.dataset.field = field;
    if (compact && !fixed) item.dataset.origin = short(label, 72);
    if (!compact) item.setAttribute("aria-pressed", String(index === selected));
    item.title = label + " · " + (error ? display : short(value, 400));
    item.setAttribute(
      "aria-label",
      tr("Edit ", "편집 · ") + short(label, 72) + " · " + short(display, 100),
    );
    if (!compact) {
      item.draggable = true;
      item.setAttribute("aria-keyshortcuts", "Alt+ArrowLeft Alt+ArrowRight");
      const tag = node("span", "traceTag", short(label, 32));
      tag.dir = "auto";
      item.append(tag);
    }
    item.append(node("bdi", "tracePieceText", display));
    item.onclick = () => choose(index);
    return item;
  });
  target.replaceChildren(...buttons);
  return buttons;
}

export function original(value, steps, host = $("traceOrigin")) {
  host.replaceChildren();
  if (value === undefined || value === "") {
    host.textContent = tr("Empty value", "빈 값");
    return;
  }
  if (!steps.length || value.length > 4096) {
    host.textContent = short(value, 1200);
    return;
  }
  let marks;
  try {
    // Trace the first step only. Each subsequent step has its own result.
    operation([steps[0]])(value);
    marks = locate(value, steps);
  } catch {
    marks = [];
  }
  let begin = 0;
  for (const [a, b] of marks) {
    host.append(value.slice(begin, a), node("mark", "", value.slice(a, b)));
    begin = b;
  }
  host.append(value.slice(begin));
}

function selector(label, options, current, change) {
  const input = document.createElement("select");
  input.setAttribute("aria-label", label);
  input.replaceChildren(...options.map(([v, name]) => new Option(name, v)));
  input.value = current;
  input.onchange = () => change(input.value);
  return input;
}
function parameter(label, value, max, onEdit, negative = false) {
  const wrap = node("label", "traceParameter", label);
  const input = document.createElement("input");
  input.type = "number";
  input.min = negative ? -max : 1;
  input.max = max;
  input.value = value;
  input.oninput = () => {
    const valid =
      input.validity.valid &&
      input.value !== "" &&
      Number.isInteger(input.valueAsNumber) &&
      input.valueAsNumber !== 0;
    input.setAttribute("aria-invalid", String(!valid));
    onEdit(valid ? String(input.valueAsNumber) : "");
  };
  wrap.append(input);
  return wrap;
}
export function operationEditor(part, onChange, focus) {
  $("noSteps").hidden = !!part.steps.length;
  $("stepAdd").disabled = part.steps.length >= 5;
  const holder = $("traceSteps");
  const elements = part.steps.map((step, index) => {
    const [kind, n, d] = step.split(":");
    const number = index + 1;
    const row = node("div", "traceOperation", "");
    const line = node("div", "traceOperationHead", "");
    const label = tr("Operation ", "단계 ") + number;
    function set(type, a, b) {
      part.steps[index] = [type, a, b].filter((x) => x !== undefined).join(":");
      onChange();
    }
    const mode = selector(
      label,
      kinds.map(([key, en, ko]) => [key, tr(en, ko)]),
      kind,
      (type) => {
        const first = {
          part: "part:2:-",
          take: "take:1:3",
          word: "word:1",
          number: "number:1",
        };
        part.steps[index] = first[type] || type;
        onChange(index);
      },
    );
    const remove = node("button", "traceDrop", "×");
    remove.setAttribute(
      "aria-label",
      tr("Remove step ", "단계 삭제 ") + number,
    );
    remove.onclick = () => {
      part.steps.splice(index, 1);
      onChange(Math.min(index, part.steps.length - 1));
    };
    line.append(node("span", "traceStepN", number), mode, remove);
    row.append(line);
    if (["part", "number", "word", "take"].includes(kind)) {
      const args = node("div", "traceArgs", "");
      args.append(
        parameter(
          kind === "take"
            ? tr("Start", "시작 위치")
            : kind === "part"
              ? tr("Part number", "부분 번호")
              : tr("Group number", "묶음 번호"),
          n,
          kind === "take" ? 9999 : 999,
          (a) => set(kind, a, part.steps[index].split(":")[2]),
          kind === "part",
        ),
      );
      if (kind === "take")
        args.append(
          parameter(tr("Length", "글자 수"), d, 9999, (b) =>
            set(kind, part.steps[index].split(":")[1], b),
          ),
        );
      if (kind === "part") {
        const title = tr("Separator", "구분자");
        const outer = node("label", "traceParameter", title);
        const options = separators.map((char) => [
          encodeURIComponent(char),
          char === " "
            ? tr("Space", "공백")
            : char === "\t"
              ? tr("Tab", "탭")
              : char,
        ]);
        outer.append(
          selector(
            title,
            options,
            encodeURIComponent(decodeURIComponent(d)),
            (b) => {
              set(kind, part.steps[index].split(":")[1], b);
            },
          ),
        );
        args.append(outer);
      }
      row.append(args);
      if (kind === "part")
        row.append(
          node(
            "small",
            "traceHelp",
            tr(
              "Count from 1, or use −1 for the last part.",
              "1부터 셉니다. −1은 마지막 부분입니다.",
            ),
          ),
        );
    }
    row.append(node("div", "traceResult", ""));
    return row;
  });
  holder.replaceChildren(...elements);
  if (focus != null)
    (elements[focus]?.querySelector("select") || $("stepAdd")).focus({
      preventScroll: true,
    });
}
export function showStepValues({ stages = [], error }) {
  [...$("traceSteps").children].forEach((node, i) => {
    const out = node.querySelector(".traceResult");
    const failed = error && i === stages.length;
    out.classList.toggle("error", !!failed);
    out.textContent = failed
      ? tr("No result for this step", "이 단계의 결과 없음")
      : i < stages.length
        ? visible(stages[i], 210)
        : "—";
  });
}
