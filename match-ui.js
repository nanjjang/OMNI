import { project } from "./engine.js";
import { suggestions, matchHeaders, referencedFields } from "./headers.js";
import { tr } from "./locale.js";
import { jobMessage } from "./job.js";
const $ = (id) => document.getElementById(id);
function text(tag, value) {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
}
function short(value) {
  return value.length > 88 ? value.slice(0, 86) + "…" : value;
}

export function headerEditor({ get, apply }) {
  const dialog = $("matchDialog"),
    search = $("matchSearch"),
    list = $("available"),
    requested = $("needed");
  let source, columns, fields, matches, active, adapted, options;
  function preview() {
    const report = $("matchNote"),
      samples = $("matchSamples");
    report.classList.remove("invalid");
    samples.replaceChildren();
    adapted = null;
    $("matchApply").disabled = true;
    const left = fields.length - matches.size;
    $("matchProgress").textContent = matches.size + " / " + fields.length;
    if (left) {
      report.textContent = tr(
        left === 1 ? "One field left" : left + " fields left",
        left + "개 열을 더 연결하세요",
      );
      return;
    }
    try {
      adapted = matchHeaders(columns, source.keys, matches);
      const data = project(
        { keys: source.keys, rows: source.rows.slice(0, 3) },
        adapted,
      );
      const grid = document.createElement("table");
      const head = grid.createTHead().insertRow();
      for (const name of data.keys.slice(0, 12)) {
        const header = text("th", name);
        header.scope = "col";
        head.append(header);
      }
      const body = grid.createTBody();
      for (const row of data.rows) {
        const cells = body.insertRow();
        for (const value of row.slice(0, 12)) {
          const cell = cells.insertCell();
          cell.textContent = short(value) || "—";
          cell.title = short(value);
        }
      }
      samples.append(grid);
      const n = data.rows.length;
      const extra =
        data.keys.length > 12 ? tr(" · first 12 columns", " · 처음 12열") : "";
      report.textContent =
        tr(
          n === 1 ? "First row" : "First " + n + " rows",
          "처음 " + n + "개 행",
        ) + extra;
      $("matchApply").disabled = fields.every(
        (field) => matches.get(field) === field,
      );
    } catch (error) {
      report.textContent = jobMessage(error);
      report.classList.add("invalid");
      // A valid binding may reveal a malformed value. Allow the user to
      // apply it and use the editor's record repair flow for that value.
      if (error.record && adapted)
        $("matchApply").disabled = fields.every(
          (field) => matches.get(field) === field,
        );
    }
  }
  function paintFields() {
    const previous = requested.scrollTop;
    requested.replaceChildren(
      ...fields.map((field, i) => {
        const btn = document.createElement("button");
        btn.dataset.name = field;
        btn.setAttribute("aria-pressed", String(field === active));
        const value = matches.get(field);
        const idx = text("small", String(i + 1).padStart(2, "0"));
        idx.setAttribute("aria-hidden", "true");
        const name = text("strong", field);
        name.title = field;
        const actual = text("span", value || tr("Choose a column", "열 선택"));
        if (value) {
          actual.title = value;
          btn.className = value === field ? "same" : "linked";
        }
        btn.append(idx, name, actual);
        btn.onclick = (event) => select(field, event.detail === 0);
        return btn;
      }),
    );
    requested.scrollTop = previous;
    const current = requested.querySelector('[aria-pressed="true"]');
    if (current) {
      const rect = current.getBoundingClientRect(),
        box = requested.getBoundingClientRect();
      if (rect.bottom > box.bottom)
        requested.scrollTop += rect.bottom - box.bottom + 2;
      else if (rect.top < box.top)
        requested.scrollTop -= box.top - rect.top + 2;
    }
  }
  function paintOptions() {
    const needle = search.value.trim().toLowerCase();
    const owners = new Map(Array.from(matches, ([key, value]) => [value, key]));
    // Keep available choices in view, including on short phone screens.
    const selected = matches.get(active);
    const ordered = [
      ...options.filter((o) => o.key === selected),
      ...options.filter((o) => !owners.has(o.key)),
      ...options.filter((o) => owners.has(o.key) && o.key !== selected),
    ];
    list.replaceChildren();
    let cursor = 0;
    function next(takeFocus) {
      let group = [];
      while (cursor < ordered.length && group.length < 60) {
        const { key, sample } = ordered[cursor++];
        if (
          needle &&
          !key.toLowerCase().includes(needle) &&
          !sample.toLowerCase().includes(needle)
        )
          continue;
        const btn = document.createElement("button");
        const current = matches.get(active) === key;
        btn.setAttribute("aria-pressed", String(current));
        const header = text("strong", key);
        header.title = key;
        const detail = text(
          "span",
          sample || tr("Empty sample", "예시 값 없음"),
        );
        detail.title = sample;
        const owner = owners.get(key);
        const state = text(
          "small",
          current
            ? tr("Selected", "선택됨")
            : owner
              ? tr("Used by ", "연결됨 · ") + owner
              : "+",
        );
        if (owner && !current) {
          state.title = state.textContent;
          btn.disabled = true;
        }
        btn.append(header, detail, state);
        btn.dataset.name = key;
        btn.onclick = (event) => {
          matches.set(active, key);
          const rest = fields.find((f) => !matches.has(f));
          select(rest || active, false);
          const focus = rest
            ? search
            : $("matchApply").disabled
              ? requested.querySelector('[aria-pressed="true"]')
              : $("matchApply");
          if (!rest || event.detail === 0)
            focus?.focus({ preventScroll: true });
          if (!rest) $("matchResult").scrollIntoView({ block: "nearest" });
        };
        group.push(btn);
      }
      list.append(...group);
      if (cursor < ordered.length) {
        const more = text("button", tr("More columns", "열 더 보기"));
        more.className = "moreFields";
        more.onclick = () => {
          more.remove();
          next(true);
        };
        list.append(more);
      }
      if (!list.children.length)
        list.append(
          text("p", tr("No matching columns", "일치하는 열이 없습니다")),
        );
      if (takeFocus) group.find((el) => !el.disabled)?.focus();
    }
    next(false);
    list.scrollTop = 0;
  }
  function select(field, focus) {
    active = field;
    $("matchChooser").textContent = tr("Column for ", "연결할 열 · ") + field;
    $("matchChooser").title = field;
    $("matchClear").hidden = !matches.has(active);
    search.value = "";
    paintFields();
    paintOptions();
    preview();
    if (focus) search.focus({ preventScroll: true });
  }
  function reset() {
    matches = suggestions(fields, source.keys);
    select(
      fields.find((field) => !matches.has(field)) ||
        fields.find((field) => field !== matches.get(field)) ||
        fields[0],
      false,
    );
  }
  function open() {
    const state = get();
    if (
      !state.table ||
      state.input ||
      state.columns.some((c) => c.warnings?.length)
    )
      return;
    fields = referencedFields(state.columns);
    if (!fields.length) return;
    source = state.table;
    columns = state.columns;
    search.placeholder = tr(
      "Search headers or sample values",
      "열 이름이나 예시 값 검색",
    );
    options = source.keys.map((key, i) => ({
      key,
      sample: source.rows
        .slice(0, 2)
        .map((row) => short(row[i]))
        .filter(Boolean)
        .join("  ·  "),
    }));
    dialog.showModal();
    reset();
    dialog.scrollTop = 0;
  }
  $("matchClear").onclick = () => {
    matches.delete(active);
    select(active, true);
  };
  $("matchReset").onclick = reset;
  search.oninput = paintOptions;
  search.onkeydown = (event) => {
    if (event.isComposing) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      list.querySelector("button:enabled")?.focus();
    }
    if (event.key === "Enter" && !event.repeat) {
      event.preventDefault();
      const ready = list.querySelectorAll("button:enabled");
      if (ready.length === 1) ready[0].click();
      else ready[0]?.focus();
    }
  };
  $("matchApply").onclick = () => {
    if (!adapted || source !== get().table || columns !== get().columns) {
      dialog.close();
      return;
    }
    const next = adapted;
    dialog.close();
    apply(next);
  };
  for (const id of ["matchColumns", "toolMatch"]) $(id).onclick = open;
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    requested.replaceChildren();
    list.replaceChildren();
    $("matchSamples").replaceChildren();
    $("matchChooser").textContent =
      $("matchChooser").title =
      $("matchNote").textContent =
      search.value =
        "";
    source = columns = fields = matches = active = adapted = options = null;
  });
  return { open };
}
