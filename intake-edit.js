import { byId as $, el } from "./entry-fields.js";
import { tr } from "./locale.js";
import { replaceCell, sourceCell } from "./intake.js";

// Keep only the last explicit edit, so a later direct paste cannot bring
// back a previous person's text. No notes or positions go into a guide.
export function noteEditor({ get, show }) {
  const dialog = $("noteCell"),
    field = $("noteValue"),
    error = $("noteError"),
    undo = $("intakeUndo");
  let edit = null,
    previous = null;
  function clear() {
    previous = null;
    undo.disabled = true;
    $("intakeChanges").textContent = "";
  }
  function commit(plan, next, r, c, message) {
    if (plan !== get() || plan.source !== $("intakeRaw").value) return;
    previous = { source: plan.source, kind: plan.kind, r, c };
    undo.disabled = false;
    show({ source: next.source, kind: next.kind, r, c }, message);
  }
  function reset() {
    edit = null;
    field.value = "";
    for (const id of ["noteTitle", "noteWhere", "noteLine", "noteError"])
      $(id).textContent = "";
  }
  function line() {
    const { left, right } = edit.location;
    const mark = el("mark", null, field.value || tr("(empty)", "(빈 값)"));
    $("noteLine").replaceChildren(
      document.createTextNode(left),
      mark,
      document.createTextNode(right),
    );
    error.textContent = "";
    $("noteApply").disabled = field.value === edit.location.value;
  }
  field.oninput = line;
  field.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      $("noteApply").click();
    }
  };
  undo.onclick = () => {
    if (!previous) return;
    const last = previous;
    clear();
    show(last, tr("Restored the previous text.", "이전 원문으로 되돌렸어요."));
  };
  $("noteApply").onclick = () => {
    const plan = get();
    if (!edit || plan !== edit.plan || plan.source !== $("intakeRaw").value)
      return;
    const { r, c, location } = edit;
    try {
      const next = replaceCell(plan, r, c, field.value);
      dialog.close();
      commit(
        plan,
        next,
        r,
        c,
        tr(
          "Edited line " + location.line + ".",
          "원문 " + location.line + "행을 수정했어요.",
        ),
      );
    } catch (e) {
      error.textContent = e.message;
    }
  };
  dialog.onclose = () => {
    if (!dialog.open) reset();
  };
  function button(r, c, content) {
    const plan = get(),
      { keys } = plan.table;
    const b = el("button", "noteTarget");
    const location = sourceCell(plan, r, c);
    const title =
      tr("Edit ", "편집 · ") +
      keys[c] +
      tr(", row ", " · ") +
      (r + 1) +
      tr(", line ", "행 · 원문 ") +
      location.line +
      tr("", "행");
    if (!content.textContent) content.textContent = "—";
    b.setAttribute("aria-label", title + " · " + content.textContent);
    b.title = title;
    b.dataset.row = r;
    b.dataset.col = c;
    b.type = "button";
    b.tabIndex = -1;
    b.append(content);
    b.onclick = () => {
      if (get() !== plan) return;
      edit = { r, c, location, plan };
      $("noteTitle").textContent = keys[c];
      $("noteWhere").textContent = tr(
        "Row " + (r + 1) + " · Line " + location.line,
        r + 1 + "행 · 원문 " + location.line + "번째 줄",
      );
      field.value = location.value;
      line();
      dialog.showModal();
      field.select();
    };
    return b;
  }
  return { clear, button, commit };
}
