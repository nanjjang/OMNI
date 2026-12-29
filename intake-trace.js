import { tr } from "./locale.js";
import { byId as $, el } from "./entry-fields.js";
import { sourceCell, pastedPosition } from "./intake.js";

// Keep the table useful as an index into the text, even when every value
// in a column is the same. Switching pages never scrolls the whole dialog.
export function trackNotes({ get, page }) {
  const grid = $("intakeGrid"),
    raw = $("intakeRaw"),
    info = $("intakeOrigin");
  let current = null;
  const target = (r, c) =>
    grid.querySelector('button[data-row="' + r + '"][data-col="' + c + '"]');
  function clear() {
    info.hidden = true;
    $("intakeSnippet").replaceChildren();
    $("intakeLine").textContent = "";
    current = null;
  }
  function point(b) {
    const plan = get();
    if (!plan?.lines || !b || current === b) return;
    if (current) {
      current.classList.remove("pointed");
      current.tabIndex = -1;
    }
    current = b;
    b.tabIndex = 0;
    b.classList.add("pointed");
    const row = +b.dataset.row,
      col = +b.dataset.col;
    const { line, left, value, right } = sourceCell(plan, row, col);
    info.hidden = false;
    $("intakeLine").textContent = tr(
      "Source · line " + line,
      "원문 · " + line + "번째 줄",
    );
    const start = left.length > 72 ? "…" + left.slice(-71) : left;
    const end = right.length > 72 ? right.slice(0, 71) + "…" : right;
    const selected =
      value.length > 92
        ? value.slice(0, 91) + "…"
        : value || tr("(empty)", "(빈 값)");
    $("intakeSnippet").replaceChildren(
      el("bdi", "", start),
      el("mark", "", selected),
      el("bdi", "", end),
    );
  }
  info.onclick = () => {
    const plan = get();
    if (!current || !plan?.lines || raw.value !== plan.source) return;
    const { line, start, end } = sourceCell(
      plan,
      +current.dataset.row,
      +current.dataset.col,
    );
    raw.focus({ preventScroll: true });
    raw.setSelectionRange(start, end);
    raw.scrollTop =
      (line - 1) * parseFloat(getComputedStyle(raw).lineHeight) -
      raw.clientHeight * 0.4;
    raw.scrollIntoView({ block: "nearest" });
  };
  function caret() {
    const plan = get();
    if (
      !plan?.lines ||
      document.activeElement !== raw ||
      raw.value !== plan.source
    )
      return;
    const field = pastedPosition(plan, raw.selectionStart);
    if (!field) return;
    const { row, col } = field;
    page(row);
    const b = target(row, col);
    if (!b) return;
    point(b);
    const r = b.getBoundingClientRect(),
      v = grid.getBoundingClientRect();
    if (r.right > v.right || r.left < v.left)
      grid.scrollLeft += r.left - v.left - 12;
    if (r.bottom > v.bottom || r.top < v.top + 48)
      grid.scrollTop += r.top - v.top - 48;
  }
  raw.addEventListener("click", caret);
  raw.addEventListener("keyup", caret);
  grid.addEventListener("focusin", (e) =>
    point(e.target.closest(".noteTarget")),
  );
  grid.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "touch" && !grid.contains(document.activeElement))
      point(e.target.closest(".noteTarget"));
  });
  grid.addEventListener("keydown", (e) => {
    const b = e.target.closest(".noteTarget");
    if (!b || !get()?.lines || e.metaKey || e.altKey || e.ctrlKey) return;
    const commands = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    if (!Object.hasOwn(commands, e.key)) return;
    e.preventDefault();
    const [dy, dx] = commands[e.key];
    const row = +b.dataset.row + dy,
      col = +b.dataset.col + dx;
    if (
      row < 0 ||
      row >= get().table.rows.length ||
      col < 0 ||
      col >= get().table.keys.length
    )
      return;
    page(row);
    const next = target(row, col);
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  function ready() {
    clear();
    point(grid.querySelector(".noteTarget"));
  }
  return { ready, clear };
}
