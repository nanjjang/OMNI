import { tr } from "./locale.js";
import { address } from "./xlsx.js";
import { jobMessage } from "./job.js";
import { cooperate } from "./steps.js";
import { inspectPackage, freeName } from "./workbook-parts.js";
import { propose } from "./workbook-copy.js";

const $ = (id) => document.getElementById(id);
const el = (tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.dir = "auto";
  return node;
};
const n = (count) => count.toLocaleString();
const pageSize = 5;

function reviewGrid(keys, rows, fill) {
  const table = document.createElement("table");
  const header = table.createTHead().insertRow();
  for (const key of keys) {
    const th = el("th", key);
    th.scope = "col";
    header.append(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) {
      const text = el("bdi", value);
      line.insertCell().append(text);
    }
  }
  const grid = $("wbGrid");
  grid.replaceChildren(table);
  grid.classList.toggle("wbChanges", fill);
  grid.scrollLeft = 0;
  grid.scrollTop = 0;
}

export function workbookStudio({ get, download }) {
  const dialog = $("copyDialog");
  const save = $("wbSave"),
    okay = $("wbConsent"),
    issue = $("wbIssue"),
    summary = $("wbSummary");
  const from = $("wbFrom"),
    to = $("wbTo"),
    name = $("wbNew");
  const prev = $("wbPrev"),
    next = $("wbNext");
  let state, pkg, ready, add, page, controller, timer;
  const available = () => !!get().book && get().book === state?.book;
  function allow() {
    save.disabled = !ready || !okay.checked || !available();
  }
  function reset() {
    clearTimeout(timer);
    controller?.abort();
    ready = null;
    save.disabled = true;
    page = 0;
    $("wbGrid").replaceChildren();
    $("wbPage").textContent = issue.textContent = "";
    prev.hidden = next.hidden = true;
  }
  function tabs() {
    const { book } = state;
    const actual = book.visible.slice(0, 3);
    if (!actual.includes(book.sheet)) actual[actual.length - 1] = book.sheet;
    const views = actual.map((sheet) => {
      const tab = el("span", sheet);
      if (sheet === book.sheet && !add) tab.className = "wbSelected";
      return tab;
    });
    if (book.sheets.length > actual.length)
      views.push(el("span", "+" + (book.sheets.length - actual.length)));
    if (add) {
      const tab = el("span", "+ " + name.value);
      tab.className = "wbSelected";
      views.push(tab);
    }
    $("wbSheets").replaceChildren(...views);
  }
  function paint() {
    const { count, kept, lines, keys } = ready;
    const start = page * pageSize;
    const { table } = state.book;
    const names = [
      tr("Cell", "셀"),
      table.keys[+to.value === 0 ? 1 : 0] ?? tr("Record", "원본"),
      tr("New value", "추가할 값"),
    ];
    const end = Math.min(start + pageSize, count);
    prev.hidden = next.hidden = add || count <= pageSize;
    prev.disabled = !start;
    next.disabled = end >= count;
    $("wbPage").textContent = add
      ? tr(
          "First " + n(Math.min(count, lines.length)) + " rows",
          "첫 " + n(Math.min(count, lines.length)) + "행",
        )
      : n(start + 1) + "–" + n(end) + " / " + n(count);
    summary.textContent = add
      ? tr(
          n(count) + " rows · " + n(keys.length) + " columns",
          n(count) + "행 · " + n(keys.length) + "열",
        )
      : tr(
          n(count) +
            (count === 1 ? " blank to fill" : " blanks to fill") +
            " · " +
            n(kept) +
            " existing values kept",
          "빈칸 " + n(count) + "개 채움 · 기존 값 " + n(kept) + "개 유지",
        );
    reviewGrid(add ? keys : names, add ? lines : lines.slice(start, end), !add);
  }
  async function plan(signal) {
    try {
      const { book, columns } = state;
      if (!pkg) {
        const data = await cooperate(inspectPackage(book), signal);
        if (signal.aborted || !dialog.open) return;
        pkg = data;
      }
      $("wbFormula").hidden = !pkg.formulas;
      const mode = { add, name: name.value, from: +from.value, to: +to.value };
      const proposal = await cooperate(
        propose(pkg, columns, mode),
        signal,
        (done) => {
          summary.textContent =
            tr("Checking rows · ", "행 확인 중 · ") +
            n(done) +
            " / " +
            n(book.table.rows.length);
        },
      );
      if (signal.aborted || !dialog.open || !available()) return;
      ready = proposal;
      paint();
      allow();
    } catch (error) {
      if (signal.aborted || !dialog.open) return;
      ready = null;
      allow();
      summary.textContent = tr("Check the workbook", "통합 문서 확인");
      issue.textContent = jobMessage(error);
    }
  }
  function update(delay = 0) {
    reset();
    tabs();
    summary.textContent = tr("Checking workbook…", "통합 문서 확인 중…");
    controller = new AbortController();
    const { signal } = controller;
    timer = setTimeout(() => plan(signal), delay);
  }
  function switchMode(other) {
    add = other;
    $("wbFill").setAttribute("aria-pressed", String(!add));
    $("wbAdd").setAttribute("aria-pressed", String(add));
    $("wbRoute").hidden = add;
    $("wbName").hidden = !add;
    update();
  }
  from.onchange = to.onchange = () => update();
  name.oninput = () => update(140);
  okay.onchange = allow;
  $("wbFill").onclick = () => switchMode(false);
  $("wbAdd").onclick = () => switchMode(true);
  prev.onclick = () => {
    if (ready && page > 0) {
      page--;
      paint();
    }
  };
  next.onclick = () => {
    if (ready && (page + 1) * pageSize < ready.count) {
      page++;
      paint();
    }
  };
  save.onclick = () => {
    if (save.disabled || !ready || !available() || !okay.checked) return;
    const file = state.book.filename.replace(/\.xlsx$/i, "");
    download(ready.blob, file + (add ? "-with-results" : "-filled") + ".xlsx");
    dialog.close();
  };
  function open() {
    if (dialog.open || $("copyBook").disabled) return;
    const { book, columns } = get();
    if (!book) return;
    state = { book, columns: structuredClone(columns) };
    okay.checked = false;
    const { table, hidden, sheets } = book;
    const nSheets = sheets.length;
    name.value = freeName(book);
    $("wbFileName").textContent = book.filename;
    $("wbFileDetails").textContent = tr(
      n(nSheets) +
        (nSheets === 1 ? " sheet" : " sheets") +
        " · " +
        n(table.rows.length) +
        " rows in " +
        book.sheet,
      "시트 " +
        n(nSheets) +
        "개 · " +
        book.sheet +
        " " +
        n(table.rows.length) +
        "행",
    );
    $("wbNotice").textContent = tr(
      "I trust this file. Keep " +
        n(nSheets) +
        (nSheets === 1 ? " sheet" : " sheets") +
        (hidden ? " (" + n(hidden) + " hidden)" : "") +
        " and file metadata.",
      "원본 파일을 신뢰하며 시트 " +
        n(nSheets) +
        "개" +
        (hidden ? "(숨김 " + n(hidden) + "개 포함)" : "") +
        "와 파일 속성을 모두 유지합니다.",
    );
    $("wbFormula").hidden = true;
    // Only physical columns can be fill targets. Linked values may be used as inputs.
    const original = book.base || table;
    const options = original.keys.map(
      (key, i) => new Option(address(i) + " · " + key, String(i)),
    );
    to.replaceChildren(...options);
    from.replaceChildren(
      ...columns.map(({ name }, i) => new Option(name, String(i))),
    );
    const blanks = new Set();
    for (const row of original.rows)
      for (let i = 0; i < row.length; i++) if (row[i] === "") blanks.add(i);
    const mapped = columns.findIndex(
      ({ name, template }) =>
        blanks.has(table.keys.indexOf(name)) && template !== "{{" + name + "}}",
    );
    const other = columns.findIndex(
      ({ name, template }) => template !== "{{" + name + "}}",
    );
    from.selectedIndex = mapped >= 0 ? mapped : Math.max(0, other);
    to.selectedIndex =
      mapped >= 0
        ? table.keys.indexOf(columns[mapped].name)
        : (blanks.values().next().value ?? 0);
    dialog.showModal();
    switchMode(!!book.base || mapped < 0);
    dialog.scrollTop = 0;
    $(add ? "wbAdd" : "wbFill").focus({ preventScroll: true });
  }
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    reset();
    state = pkg = null;
    for (const id of [
      "wbFrom",
      "wbTo",
      "wbFileName",
      "wbFileDetails",
      "wbSheets",
      "wbNotice",
      "wbSummary",
    ])
      $(id).replaceChildren();
    name.value = "";
    okay.checked = false;
  });
  $("copyBook").onclick = open;
  return {
    refresh(valid) {
      const { book } = get();
      $("bookActions").hidden = !book;
      $("copyBook").disabled = !book || !valid;
      $("wbSource").textContent = book
        ? book.filename + " / " + book.sheet
        : "";
      $("wbActionHint").textContent = book
        ? tr("Keep the other sheets and formatting", "다른 시트와 서식 유지")
        : "";
    },
    open,
  };
}
