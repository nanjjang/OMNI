import { runJob } from "./job.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
function make(label, fn) {
  let b = document.createElement("button");
  b.textContent = label;
  b.onclick = fn;
  return b;
}
function grid(columns) {
  const result = document.createElement("table");
  const row = result.createTHead().insertRow();
  for (const name of ["#", ...columns]) {
    const t = document.createElement("th");
    t.scope = "col";
    t.textContent = name;
    row.append(t);
  }
  result.createTBody();
  return result;
}
export function sheet({ get, select, reset, preview }) {
  let rawMode = false;
  const host = $("sheet");
  function mode(raw) {
    rawMode = raw;
    $("raw").hidden = !raw;
    host.hidden = raw;
    $("rawView").setAttribute("aria-pressed", String(raw));
    $("tableView").setAttribute("aria-pressed", String(!raw));
    if (!raw) paint();
  }
  function paint() {
    if (rawMode) return;
    const { table, row } = get();
    const x = host.scrollLeft,
      y = host.scrollTop,
      old = host.dataset.page;
    host.replaceChildren();
    if (!table) {
      const d = document.createElement("div");
      d.className = "empty";
      d.textContent = $("count").textContent;
      d.append(
        make(tr("Paste / edit", "붙여넣기 / 편집"), () => $("rawView").click()),
      );
      host.append(d);
      return;
    }
    const offset = Math.floor(row / 50) * 50;
    host.dataset.page = String(offset);
    const view = grid(table.keys),
      body = view.tBodies[0];
    table.rows.slice(offset, offset + 50).forEach((values, i) => {
      const index = offset + i;
      const line = body.insertRow();
      if (index === row) line.className = "selected";
      const hit = make(String(index + 1), () => {
        select(index);
        host.focus({ preventScroll: true });
      });
      hit.setAttribute(
        "aria-label",
        tr("Select row ", "행 선택 ") + (index + 1),
      );
      hit.setAttribute("aria-pressed", String(index === row));
      hit.tabIndex = index === row ? 0 : -1;
      line.insertCell().append(hit);
      line.onclick = (e) => {
        if (!e.target.closest("button")) hit.click();
      };
      for (const [column, value] of values.entries()) {
        const cell = line.insertCell();
        cell.dataset.field = column;
        cell.textContent = value || "—";
        cell.title = value;
      }
    });
    host.append(view);
    host.scrollLeft = x;
    host.scrollTop = old === host.dataset.page ? y : 0;
    const box = body.rows[row - offset].getBoundingClientRect(),
      area = host.getBoundingClientRect();
    if (box.bottom > area.bottom)
      host.scrollTop += box.bottom - area.bottom + 1;
    if (box.top < area.top + view.tHead.offsetHeight)
      host.scrollTop -= area.top + view.tHead.offsetHeight - box.top + 1;
  }
  host.onkeydown = (e) => {
    const { table, row } = get();
    if (!table) return;
    const offset = { ArrowUp: -1, ArrowDown: 1, PageUp: -50, PageDown: 50 }[
      e.key
    ];
    if (offset) {
      e.preventDefault();
      select(Math.min(table.rows.length - 1, Math.max(0, row + offset)));
      host.focus({ preventScroll: true });
    }
  };
  $("tableView").onclick = () => mode(false);
  $("rawView").onclick = () => {
    mode(true);
    $("raw").focus();
    if (get().fresh) $("raw").select();
  };
  $("blank").onclick = () => {
    if (
      !get().fresh &&
      $("raw").value &&
      !confirm(
        tr(
          "Clear data and start over?",
          "데이터와 규칙을 지우고 새로 시작할까요?",
        ),
      )
    )
      return;
    reset();
    $("rawView").click();
  };
  $("findNext").onclick = async () => {
    const { table, row } = get();
    if (!table) return;
    const text = $("find").value.trim().toLocaleLowerCase();
    if (!text) return;
    function* search() {
      for (let i = 1; i <= table.rows.length; i++) {
        const n = (row + i) % table.rows.length;
        if (
          table.rows[n].some((value) =>
            value.toLocaleLowerCase().includes(text),
          )
        )
          return n;
        if (i % 2048 === 0) yield i;
      }
      return -1;
    }
    const n = await runJob(
      tr("Finding a row", "행 검색 중"),
      table.rows.length,
      search(),
      (message) => $("find").setCustomValidity(message),
    );
    if (n === null || table !== get().table) return;
    if (n >= 0) {
      $("find").setCustomValidity("");
      mode(false);
      select(n);
      return;
    }
    $("find").setCustomValidity(
      tr("No matching row", "일치하는 행이 없습니다"),
    );
    $("find").reportValidity();
  };
  $("find").oninput = () => $("find").setCustomValidity("");
  $("find").onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing && !e.repeat) {
      // A progress dialog may take focus before the browser dispatches the default Enter action.
      e.preventDefault();
      $("findNext").click();
    }
  };
  $("expand").onclick = () => {
    const target = $("full"),
      total = get().table.rows.length,
      size = 100;
    let offset = Math.floor(get().row / size) * size;
    function page() {
      const data = preview(offset, size);
      if (!data) {
        $("wide").close();
        return false;
      }
      const controls = document.createElement("div");
      controls.className = "bar pager";
      const info = document.createElement("span");
      info.textContent =
        offset + 1 + " – " + Math.min(offset + size, total) + " / " + total;
      const back = make(tr("Previous", "이전"), () => {
          offset -= size;
          page();
        }),
        next = make(tr("Next", "다음"), () => {
          offset += size;
          page();
        });
      back.disabled = !offset;
      next.disabled = offset + size >= total;
      controls.append(back, info, next);
      const view = grid(data.keys);
      data.rows.forEach((r, i) => {
        const line = view.tBodies[0].insertRow();
        if (i + offset === get().row) line.className = "selected";
        line.insertCell().textContent = i + offset + 1;
        for (const v of r) line.insertCell().textContent = v;
      });
      target.replaceChildren(controls, view);
      target.scrollTop = 0;
      return true;
    }
    if (page()) $("wide").showModal();
  };
  return { mode, paint };
}
