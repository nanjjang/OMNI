import { tr } from "./locale.js";
import { runJob } from "./job.js";
import { findValues } from "./result-find.js";
const $ = (id) => document.getElementById(id);

// Split the 150-row serialization preview into small interactive pages.
// Operators always export the original full projection.
const ROWS = 15;
const FIELDS = 16;
const n = (x) => x.toLocaleString();
function equivalent(a, b) {
  return (
    a.table === b.table &&
    a.columns.length === b.columns.length &&
    a.columns.every(
      (c, i) =>
        c.name === b.columns[i].name && c.template === b.columns[i].template,
    )
  );
}
function clipped(text, limit) {
  if (text.length <= limit) return text;
  const end = limit - Number(/[\ud800-\udbff]/.test(text[limit - 1]));
  return text.slice(0, end) + "…";
}
function node(tag, name) {
  const el = document.createElement(tag);
  el.textContent = name;
  return el;
}
function begin(x, size) {
  return Math.floor(x / size) * size;
}
function label(cell, name) {
  cell.setAttribute("aria-label", name);
  return cell;
}

export function resultView({ select, inspect, onError }) {
  const root = $("resultViews"),
    box = $("resultCells");
  const query = $("resultQuery");
  let state,
    preferred,
    field = 0,
    at = 0,
    results = null,
    cursor = -1,
    request = 0;
  function shown() {
    return (
      preferred ??
      (state.columns.length > 1 && ["csv", "tsv", "txt"].includes(state.format))
    );
  }
  function ref(row, col) {
    return box.querySelector(
      'button[data-row="' + row + '"][data-col="' + col + '"]',
    );
  }
  function anchor() {
    return state && shown() ? ref(at, field) || $("dataMode") : $("out");
  }
  function focus() {
    const el = anchor();
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function clearQuery() {
    request++;
    results = null;
    cursor = -1;
    $("resultHits").textContent = "";
    $("nextHit").disabled = $("prevHit").disabled = !query.value;
    box
      .querySelectorAll(".resultHit")
      .forEach((el) => el.classList.remove("resultHit"));
  }
  function searchActive(value) {
    $("resultSearch").hidden = !value;
    $("findOutput").setAttribute("aria-pressed", String(value));
    if (value) {
      preferred = true;
      if (state) paint();
      query.focus();
      query.select();
    } else {
      query.value = "";
      clearQuery();
    }
  }
  function reset() {
    clear();
    preferred = null;
  }
  function clear() {
    searchActive(false);
    root.hidden = true;
    box.replaceChildren();
    $("valueBand").replaceChildren();
    $("out").hidden = false;
    state = null;
    field = at = 0;
  }
  function displayValue(button, text, heading, row) {
    const name = node("span", clipped(heading, 100));
    name.className = "dataKey";
    name.dir = "auto";
    const val = node(
      "bdi",
      text === "" ? tr("Empty", "빈 값") : clipped(text, 450),
    );
    val.className = "dataValue";
    if (text === "") val.classList.add("emptyValue");
    button.title = clipped(text, 320);
    button.append(name, " ", val);
    // Start with the actual text shown by the compact card, including its
    // truncation point, so dictating that text identifies this control.
    label(
      button,
      name.textContent +
        " " +
        val.textContent +
        " · " +
        tr("Row " + n(row + 1), "행 " + n(row + 1)),
    );
  }
  function reveal() {
    const target = ref(at, field);
    if (!target) return;
    const rect = target.getBoundingClientRect(),
      view = box.getBoundingClientRect();
    const head =
      box.querySelector("thead")?.getBoundingClientRect().height || 0;
    const rowHead = target.closest("tr").querySelector("th");
    const sticky =
      getComputedStyle(rowHead).position === "sticky" ? rowHead.offsetWidth : 0;
    // A vertical card can fit the whole record. Keep its other fields
    // alongside a search hit instead of stranding the hit at the bottom.
    const record = target.closest("tr").getBoundingClientRect();
    const bounds =
      !sticky && record.height <= box.clientHeight - head ? record : rect;
    const top = view.top + head;
    const available = box.clientHeight - head;
    if (bounds.top < top - 1 || bounds.bottom > top + available + 1)
      box.scrollTop +=
        bounds.top - top - Math.max(0, (available - bounds.height) / 2);
    if (rect.left < view.left + sticky)
      box.scrollLeft -= view.left + sticky - rect.left + 1;
    else if (rect.right > view.left + box.clientWidth)
      box.scrollLeft += rect.right - view.left - box.clientWidth + 1;
  }
  // Crossing the container breakpoint turns a single line into a tall
  // record. Restore the selected cell inside the pane without moving the page.
  new ResizeObserver(() => {
    if (state && !box.hidden && box.clientWidth) reveal();
  }).observe(box);
  function active(row, col, moveFocus) {
    const previous = box.querySelector('[data-col][tabindex="0"]');
    if (previous) {
      previous.tabIndex = -1;
      previous.closest("tr").classList.remove("isCurrent");
    }
    at = row;
    field = col;
    const el = ref(row, col);
    if (!el) return;
    el.tabIndex = 0;
    el.closest("tr").classList.add("isCurrent");
    if (moveFocus) el.focus({ preventScroll: true });
    reveal();
  }
  function go(row, col, moveFocus = false) {
    const { columns, table } = state;
    const r = Math.min(table.rows.length - 1, Math.max(0, row));
    const c = Math.min(columns.length - 1, Math.max(0, col));
    const rebuild = begin(c, FIELDS) !== begin(field, FIELDS);
    field = c;
    if (r !== state.row) select(r);
    else if (rebuild) paint();
    if (!state) return;
    if (shown()) active(r, c, moveFocus);
  }
  function viewRows(first, last) {
    const { data, offset } = state;
    const keys = data.keys,
      width = keys.length;
    const start = begin(field, FIELDS);
    const table = document.createElement("table");
    table.setAttribute(
      "aria-label",
      tr(
        "Results. Use arrow keys to move and Enter to trace a value.",
        "결과 표. 방향키로 이동하고 Enter로 값의 출처를 확인하세요.",
      ),
    );
    const h = table.createTHead().insertRow();
    for (const title of ["#", ...keys.slice(start, start + FIELDS)]) {
      const th = node("th", clipped(title, 112));
      th.scope = "col";
      th.dir = "auto";
      th.title = clipped(title, 512);
      h.append(th);
    }
    const body = table.createTBody();
    for (let i = first; i < last; i++) {
      const row = body.insertRow();
      const num = node("th", n(i + 1));
      num.scope = "row";
      row.append(num);
      const cells = data.rows[i - offset];
      for (let j = start; j < Math.min(width, start + FIELDS); j++) {
        const b = document.createElement("button");
        b.dataset.row = i;
        b.dataset.col = j;
        b.tabIndex = -1;
        const text = cells[j];
        displayValue(b, text, keys[j], i);
        if (
          results?.length &&
          text
            .normalize("NFC")
            .toLowerCase()
            .includes(query.value.normalize("NFC").toLowerCase())
        )
          b.classList.add("resultHit");
        row.insertCell().append(b);
      }
    }
    box.replaceChildren(table);
    const page = first + "/" + start;
    if (box.dataset.page !== page) {
      box.scrollLeft = 0;
      box.scrollTop = 0;
    }
    box.dataset.page = page;
    active(at, field, false);
  }
  function paint() {
    if (!state) return;
    root.hidden = false;
    const { format, row, table, columns } = state;
    const data = shown(),
      size = data ? ROWS : 150;
    $("dataMode").setAttribute("aria-pressed", String(data));
    $("fileMode").setAttribute("aria-pressed", String(!data));
    $("fileName").textContent =
      format === "txt" ? tr("Text", "텍스트") : format.toUpperCase();
    $("out").hidden = data;
    $("resultsData").hidden = !data;
    $("valueTip").textContent = data
      ? tr("Select a value to trace it.", "값을 누르면 출처를 볼 수 있어요.")
      : tr("File preview", "파일 미리보기");
    const first = begin(row, size),
      last = Math.min(table.rows.length, first + size);
    $("valueBack").disabled = !first;
    $("valueForward").disabled = last >= table.rows.length;
    $("valueBack").hidden =
      $("valueForward").hidden =
      $("valueRange").hidden =
        table.rows.length <= size;
    $("valueRange").textContent =
      n(first + 1) + "–" + n(last) + " / " + n(table.rows.length);
    const band = $("valueBand");
    band.hidden = !data || columns.length <= FIELDS;
    if (!band.hidden) {
      const choices = [];
      for (let i = 0; i < columns.length; i += FIELDS)
        choices.push(
          new Option(
            tr("Fields ", "열 ") +
              n(i + 1) +
              "–" +
              n(Math.min(i + FIELDS, columns.length)),
            String(i),
          ),
        );
      band.replaceChildren(...choices);
      band.value = String(begin(field, FIELDS));
    }
    if (data) viewRows(first, last);
    else {
      box.replaceChildren();
      const selected = $("out").querySelector(".selectedLine");
      if (selected) {
        const area = $("out").getBoundingClientRect(),
          line = selected.getBoundingClientRect();
        if (line.top < area.top || line.bottom > area.bottom)
          $("out").scrollTop += line.top - area.top - area.height / 2;
      }
    }
  }
  function update({ table, columns, row, format, data, offset }) {
    const fresh = {
      table,
      columns: columns.map(({ name, template }) => ({ name, template })),
      row,
      format,
      data,
      offset,
    };
    if (!state || !equivalent(state, fresh)) {
      if (!state || state.table !== table) field = 0;
      clearQuery();
      box.scrollLeft = box.scrollTop = 0;
    }
    if (state && state.format !== format) {
      preferred = null;
      searchActive(false);
    }
    state = fresh;
    field = Math.min(field, columns.length - 1);
    at = row;
    query.placeholder = tr("Find in results", "결과에서 찾기");
    paint();
  }
  $("dataMode").onclick = () => {
    preferred = true;
    paint();
  };
  $("fileMode").onclick = () => {
    searchActive(false);
    preferred = false;
    paint();
  };
  $("valueBack").onclick = () => {
    const size = shown() ? ROWS : 150;
    go(begin(state.row, size) - size, field);
  };
  $("valueForward").onclick = () => {
    const size = shown() ? ROWS : 150;
    go(begin(state.row, size) + size, field);
  };
  $("valueBand").onchange = () => go(at, Number($("valueBand").value));
  $("findOutput").onclick = () => searchActive($("resultSearch").hidden);
  $("closeHits").onclick = () => {
    searchActive(false);
    $("findOutput").focus();
  };
  box.onclick = (e) => {
    const cell = e.target.closest("button[data-col]");
    if (!cell || !state) return;
    const r = Number(cell.dataset.row),
      c = Number(cell.dataset.col);
    go(r, c, true);
    if (state) inspect(r, c);
  };
  box.onkeydown = (e) => {
    const cell = e.target.closest("button[data-col]");
    if (!cell || !state || e.isComposing || e.altKey) return;
    const r = +cell.dataset.row,
      c = +cell.dataset.col;
    const target = {
      ArrowRight: [r, c + 1],
      ArrowLeft: [r, c - 1],
      ArrowUp: [r - 1, c],
      ArrowDown: [r + 1, c],
      PageUp: [r - ROWS, c],
      PageDown: [r + ROWS, c],
      Home: [e.ctrlKey ? 0 : r, 0],
      End: [
        e.ctrlKey ? state.table.rows.length - 1 : r,
        state.columns.length - 1,
      ],
    }[e.key];
    if (!target) return;
    e.preventDefault();
    go(...target, true);
  };
  async function find(delta) {
    if (!query.value || !state) return;
    const width = state.columns.length;
    if (results == null) {
      const ticket = ++request,
        start = state;
      const hits = await runJob(
        tr("Searching results", "결과 찾는 중"),
        state.table.rows.length,
        findValues(state.table, state.columns, query.value),
        onError,
      );
      if (ticket !== request || !hits || state !== start) return;
      results = hits;
      cursor = delta < 0 ? 0 : -1;
      paint();
    }
    if (!results.length) {
      $("resultHits").textContent = tr("No matches", "일치 없음");
      return;
    }
    cursor = (cursor + delta + results.length) % results.length;
    $("resultHits").textContent = n(cursor + 1) + " / " + n(results.length);
    const hit = results[cursor];
    go(Math.floor(hit / width), hit % width);
  }
  query.oninput = clearQuery;
  query.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      find(e.shiftKey ? -1 : 1);
    }
    if (e.key === "Escape") {
      e.preventDefault();
      $("closeHits").click();
    }
  };
  $("nextHit").onclick = () => find(1);
  $("prevHit").onclick = () => find(-1);
  return { reset, clear, update, anchor, focus, go };
}
