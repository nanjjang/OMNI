import { answerColumns, completionRecipe } from "./completion.js";
import Papa from "papaparse";
import { tr } from "./locale.js";
import { findRules, maxExamples } from "./teaching.js";
import { compareRules } from "./disagree.js";
import { guidance, resetPreview, display, label } from "./teach-panel.js";
import { cooperate, blocks } from "./steps.js";
import { runJob, jobMessage } from "./job.js";

const $ = (id) => document.getElementById(id);
function* validate(table, columns) {
  for (const block of blocks(table, columns))
    yield block.offset + block.rows.length;
  return true;
}

export function teachByExample({ get, apply }) {
  const dialog = $("teachDialog");
  const holder = $("teachRows");
  const mode = $("teachMode");
  const name = $("teachName");
  const problem = $("teachProblem");
  const save = $("teachApply");
  let state,
    examples,
    selected = "",
    timer,
    controller,
    applying = false,
    choice = "";
  function cancel() {
    clearTimeout(timer);
    controller?.abort();
  }
  function nextIndex() {
    const excluded = new Set(examples.map((e) => e.index));
    for (let i = 0; i < state.table.rows.length; i++) {
      const n = (state.row + i) % state.table.rows.length;
      if (!excluded.has(n) && !occupied(n)) return n;
    }
    return -1;
  }
  function columns() {
    const { spec, table, active } = state;
    if (state.profile) {
      const { column, name } = state.profile;
      const proposed = completionRecipe(table, state.profile, selected);
      Object.assign(proposed[column], {
        teaching: structuredClone(examples),
        teachingFrom: name,
      });
      return proposed;
    }
    const next = {
      name: mode.value === "replace" ? spec[active].name : name.value.trim(),
      template: selected,
      teaching: structuredClone(examples),
    };
    if (mode.value === "replace")
      return spec.map((c, i) => (i === active ? next : c));
    const old =
      mode.value === "source"
        ? table.keys.map((key) => ({ name: key, template: "{{" + key + "}}" }))
        : spec;
    return [...old, next];
  }
  function enable() {
    problem.textContent = "";
    save.disabled = true;
    name.hidden = !!state.profile || mode.value === "replace";
    if (!selected || applying) return;
    const proposed = columns();
    if (
      proposed.some((c) => !c.name?.trim()) ||
      new Set(proposed.map((c) => c.name)).size !== proposed.length
    ) {
      problem.textContent = tr(
        "Use a unique column name.",
        "다른 열과 겹치지 않는 이름을 쓰세요.",
      );
      return;
    }
    if (proposed.some((c) => c.warnings?.length)) {
      problem.textContent = tr(
        "Resolve the other columns first.",
        "다른 열의 규칙을 먼저 확인하세요.",
      );
      return;
    }
    save.disabled = false;
  }
  mode.onchange = name.oninput = enable;
  async function compute(signal, focus) {
    const { table } = state;
    try {
      const result = findRules(table, examples, state.profile?.column);
      if (result.issue) {
        guidance(result.issue, table, examples);
        return;
      }
      const report = await cooperate(
        compareRules(table, result.rules, state.profile?.column),
        signal,
        (done) => {
          $("teachCount").textContent =
            done.toLocaleString() + " / " + table.rows.length.toLocaleString();
        },
      );
      if (signal.aborted || !dialog.open) return;
      display({
        table,
        examples,
        report,
        profile: state.profile,
        limited: result.limited,
        accept,
        preferred: choice,
        select: (rule) => {
          selected = choice = rule;
          enable();
        },
      });
      if (focus) {
        const target =
          $("teachAnswers").querySelector("button:not(:disabled)") ||
          $("teachRules").querySelector("button") ||
          $("teachHead");
        target.focus({ preventScroll: true });
        dialog.querySelector(".teachStage").scrollIntoView({
          block: matchMedia("(max-width:775px)").matches ? "start" : "nearest",
          behavior: "instant",
        });
      }
    } catch (error) {
      if (!signal.aborted) {
        resetPreview();
        problem.textContent = jobMessage(error);
      }
    }
  }
  function update({ delay = 0, focus = false, keep = false } = {}) {
    cancel();
    selected = "";
    if (!keep) choice = "";
    resetPreview();
    const { table } = state;
    const filled = examples.every((e) => e.value.trim() && table.rows[e.index]);
    guidance(filled ? "working" : "incomplete", table, examples);
    if (!filled) return;
    controller = new AbortController();
    const { signal } = controller;
    timer = setTimeout(() => compute(signal, focus), delay);
  }
  function focusBox(index) {
    const box = holder.querySelectorAll("textarea")[index];
    if (box) {
      box.focus();
      box.select();
    }
  }
  function accept(index, value) {
    if (
      examples.length >= maxExamples ||
      examples.some((e) => e.index === index)
    )
      return;
    examples.push({ index, value });
    paint();
    update({ focus: !!value });
    if (!value) focusBox(examples.length - 1);
    else
      holder.lastElementChild.scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
  }
  function paste(e, example) {
    const text = e.clipboardData?.getData("text/plain");
    if (!text || !text.trimEnd().includes("\n")) return;
    e.preventDefault();
    const { data, errors } = Papa.parse(text.replace(/[\r\n]+$/, ""), {
      delimiter: "\t",
    });
    const start = example.index;
    if (
      state.profile &&
      data.some((_, i) => state.table.rows[start + i] && occupied(start + i))
    ) {
      problem.textContent = tr(
        "Paste only into consecutive empty rows.",
        "빈칸이 연속된 행에만 붙여넣으세요.",
      );
      return;
    }
    const rest = examples.filter(
      (o) => o.value && (o.index < start || o.index >= start + data.length),
    );
    if (
      errors.length ||
      data.some((r) => r.length !== 1 || !r[0].trim()) ||
      rest.length + data.length > maxExamples ||
      start + data.length > state.table.rows.length
    ) {
      problem.textContent = tr(
        "Paste one answer per row, up to eight rows within this table.",
        "현재 표 안에서 한 열로 최대 8개 행의 답을 붙여넣으세요.",
      );
      return;
    }
    if (
      examples.some((o) => o !== example && o.value && !rest.includes(o)) &&
      !confirm(
        tr("Replace answers for rows ", "다음 행의 답을 바꿀까요? ") +
          (start + 1) +
          "–" +
          (start + data.length) +
          tr("?", "행"),
      )
    )
      return;
    examples = [
      ...rest,
      ...data.map(([value], i) => ({ value, index: start + i })),
    ].sort((a, b) => a.index - b.index);
    if (examples.length < 2) examples.push({ index: nextIndex(), value: "" });
    paint();
    update({ focus: true });
  }
  function record(example, i) {
    const { table } = state;
    const fixed = occupied(example.index);
    const panel = label("div", "", "teachRecord");
    const head = label("div", "", "teachSource");
    const field = label("label", tr("Row", "행"));
    const number = label("input", "");
    number.type = "number";
    number.min = 1;
    number.max = table.rows.length;
    number.value = example.index + 1;
    number.style.setProperty(
      "--digits",
      String(Math.max(2, String(table.rows.length).length)),
    );
    number.setAttribute(
      "aria-label",
      tr("Source row for example ", "예시 원본 행 ") + (i + 1),
    );
    field.append(number);
    const source = label("div", "", "teachCells");
    const answer = label("textarea", "");
    answer.rows = 1;
    answer.spellcheck = false;
    answer.value = example.value;
    answer.readOnly = number.readOnly = !!fixed;
    answer.placeholder = tr("Result for this row", "이 행에 원하는 결과");
    answer.setAttribute(
      "aria-label",
      tr("Answer for row ", "원하는 결과 · ") +
        (example.index + 1) +
        tr("", "행"),
    );
    number.oninput = () => {
      cancel();
      selected = "";
      resetPreview();
      guidance("incomplete", table, examples);
    };
    number.onchange = () => {
      const index = number.valueAsNumber - 1;
      const valid =
        Number.isInteger(index) &&
        table.rows[index] &&
        !occupied(index) &&
        !examples.some((o) => o !== example && o.index === index);
      if (valid && index !== example.index) {
        example.index = index;
        example.value = "";
      }
      paint();
      update();
      if (!valid)
        problem.textContent = tr(
          "Choose a different row in the table.",
          "현재 표에서 겹치지 않는 행을 고르세요.",
        );
      focusBox(i);
    };
    number.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        number.blur();
      }
    };
    for (const [k, key] of table.keys.entries()) {
      if (state.profile?.column === k) continue;
      const value = table.rows[example.index][k];
      const b = label("button", "");
      b.append(
        label("small", key),
        label(
          "bdi",
          value.length > 220 ? value.slice(0, 220) + "…" : value || "—",
        ),
      );
      b.title = key + " · " + value.slice(0, 2000);
      b.disabled = !!fixed || !value || value.length > 256;
      b.onclick = () => {
        answer.setRangeText(
          value,
          answer.selectionStart,
          answer.selectionEnd,
          "end",
        );
        answer.focus();
        answer.oninput();
      };
      source.append(b);
    }
    head.append(field, source);
    if (examples.length > 2 && !fixed) {
      const remove = label("button", "×", "teachRemove");
      remove.setAttribute(
        "aria-label",
        tr("Remove example ", "예시 삭제 ") + (i + 1),
      );
      remove.onclick = () => {
        examples.splice(i, 1);
        paint();
        update();
        focusBox(Math.min(examples.length - 1, i));
      };
      head.append(remove);
    }
    answer.oninput = () => {
      example.value = answer.value;
      answer.style.height = "auto";
      answer.style.height = Math.min(108, answer.scrollHeight + 2) + "px";
      update({ delay: 160 });
    };
    if (!fixed) answer.onpaste = (e) => paste(e, example);
    answer.onkeydown = (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      if (i + 1 < examples.length) focusBox(i + 1);
      else update({ focus: true });
    };
    panel.append(head, answer);
    return panel;
  }
  function paint() {
    const profile = state.profile;
    const fromFile = !!profile;
    $("teachLabel").textContent = fromFile
      ? tr("Existing answers", "기존 값에서 찾기")
      : tr("Your examples", "원하는 결과");
    $("teachReset").hidden = fromFile && examples.length === 2;
    $("teachHint").textContent = fromFile
      ? tr(
          "Two examples shown. All " +
            profile.filled.toLocaleString() +
            " existing answers must match. A saved rule recalculates this column on new files.",
          "기존 답 중 2개를 표시합니다. 입력된 " +
            profile.filled.toLocaleString() +
            "개가 모두 일치해야 해요. 새 파일에 규칙을 쓰면 이 열 전체를 다시 계산합니다.",
        )
      : tr(
          "Type the results you want, or paste a column of answers.",
          "원하는 결과를 입력하거나 여러 행의 답을 한 열로 붙여넣으세요.",
        );
    $("teachWrite").hidden = mode.hidden = fromFile;
    name.hidden = fromFile || mode.value === "replace";
    $("teachFilling").hidden = !fromFile;
    $("teachFilling").textContent = fromFile
      ? tr("Keep all columns · Fill ", "모든 열 유지 · 빈칸 ") +
        profile.blanks.toLocaleString() +
        tr(
          profile.blanks === 1 ? " blank in " : " blanks in ",
          "개 채우기 · ",
        ) +
        profile.name
      : "";

    holder.replaceChildren(...examples.map(record));
    $("teachAdd").disabled = examples.length >= maxExamples || nextIndex() < 0;
  }

  function sourcePicker(initial) {
    const { table, spec, active } = state;
    const col = spec[active];
    const empty = spec.length === 1 && !col.template;
    const revisiting =
      col.teachingFrom &&
      col.teaching &&
      spec.length === table.keys.length &&
      spec.every(
        (c, i) =>
          c.name === table.keys[i] &&
          (i === active || c.template === "{{" + c.name + "}}"),
      );
    const options =
      !initial && (empty || revisiting) ? answerColumns(table) : [];
    state.options = options;
    const picker = $("teachFrom");
    picker.replaceChildren(
      new Option(tr("Type examples", "직접 입력"), "-1"),
      ...options.map(
        (p) =>
          new Option(tr("Fill blanks · ", "빈칸 채우기 · ") + p.name, p.column),
      ),
    );
    $("teachOrigin").hidden = !options.length;
    const start = revisiting
      ? options.find((p) => p.name === col.teachingFrom)
      : options.length === 1 && !state.current
        ? options[0]
        : null;
    if (start) {
      if (!revisiting) examples = structuredClone(start.examples);
      state.profile = start;
      picker.value = String(start.column);
    }
    state.drafts = new Map();
  }
  $("teachFrom").onchange = () => {
    const { profile, options, row, drafts } = state;
    drafts.set(profile?.column ?? -1, { examples, choice });
    const index = Number($("teachFrom").value);
    state.profile = options.find((p) => p.column === index);
    if (drafts.has(index)) ({ examples, choice } = drafts.get(index));
    else {
      choice = "";
      if (state.profile) examples = structuredClone(state.profile.examples);
      else {
        examples = [{ index: row, value: "" }];
        examples.push({ index: nextIndex(), value: "" });
      }
    }
    paint();
    update({ keep: true });
    if (!state.profile) focusBox(0);
  };
  function occupied(index) {
    return (
      state.profile && state.table.rows[index][state.profile.column] !== ""
    );
  }
  $("teachAdd").onclick = () => {
    const next = nextIndex();
    if (next >= 0) accept(next, "");
  };
  $("teachReset").onclick = () => {
    if (state.profile) {
      examples = structuredClone(state.profile.examples);
      paint();
      update();
      return;
    }
    examples = [{ index: state.row, value: "" }];
    accept(nextIndex(), "");
    focusBox(0);
  };
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    $("teachFrom").replaceChildren();
    $("teachFilling").textContent = "";
    cancel();
    holder.replaceChildren();
    resetPreview();
    $("teachBadge").textContent = $("teachHead").textContent = "";
    $("teachOther").onclick = null;
    examples = state = null;
    selected = choice = "";
  });
  save.onclick = async () => {
    if (!selected || applying || save.disabled) return;
    const proposed = columns();
    const { table, active, spec } = state;
    const target =
      state.profile?.column ??
      (mode.value === "replace" ? active : proposed.length - 1);
    applying = save.disabled = true;
    const ok = await runJob(
      tr("Checking all columns", "모든 열 확인 중"),
      table.rows.length,
      validate(table, proposed),
      (message) => {
        problem.textContent = message;
      },
    );
    applying = false;
    save.disabled = !selected;
    if (!ok || !dialog.open || get().table !== table || get().spec !== spec)
      return;
    dialog.close();
    apply(proposed, target);
  };
  function open(initial) {
    if (dialog.open || applying) return;
    const { table, spec, row, active, current } = get();
    if (!table || table.rows.length < 2) return;
    state = { table, spec, row, active, current };
    const col = spec[active];
    const pins = Object.entries(col.examples || {}).map(([n, value]) => ({
      index: Number(n),
      value,
    }));
    examples = structuredClone(
      initial || col.teaching || pins.slice(0, maxExamples),
    );
    if (!examples.some((e) => e.index === row) && examples.length < 2)
      examples.push({ index: row, value: current });
    if (examples.length < 2) examples.push({ index: nextIndex(), value: "" });
    choice = col.teaching ? col.template : "";
    const empty = spec.length === 1 && !col.template;
    mode.options[0].textContent = tr("Replace ", "현재 열 · ") + col.name;
    mode.options[1].hidden = empty;
    mode.options[2].hidden = !empty || table.keys.length > 100;
    mode.value = "replace";
    name.hidden = true;
    const base = tr("Result", "결과");
    let i = 2;
    name.value = base;
    while (
      table.keys.includes(name.value) ||
      spec.some((c) => c.name === name.value)
    )
      name.value = base + " " + i++;
    sourcePicker(initial);
    paint();
    dialog.showModal();
    dialog.scrollTop = holder.scrollTop = 0;
    for (const a of holder.querySelectorAll("textarea"))
      a.style.height = Math.min(108, a.scrollHeight + 2) + "px";
    update({ keep: true });
    const first = examples.findIndex((e) => !e.value);
    if (first >= 0) focusBox(first);
    else $("teachHead").focus({ preventScroll: true });
  }
  $("teachOpen").onclick = () => open();
  return { open };
}
