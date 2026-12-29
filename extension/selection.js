// This function is serialized by chrome.scripting and runs in the isolated world.
export function selection(action = "read", expected = "", replacement = "") {
  const origin = Symbol.for("omni.selection.origin");
  if (action === "read") delete globalThis[origin];
  const el = document.activeElement;
  const editable = el instanceof HTMLTextAreaElement;
  if (el instanceof HTMLInputElement)
    return { error: "Single-line and password fields are excluded." };
  if (editable) {
    const { selectionStart: start, selectionEnd: end } = el;
    const text = el.value.slice(start, end);
    if (!text) return { error: "Select table text first." };
    if (action === "read") {
      if (!el.readOnly && !el.disabled)
        globalThis[origin] = { field: new WeakRef(el), start, end };
      return { text, editable: !el.readOnly && !el.disabled };
    }
    const original = globalThis[origin];
    delete globalThis[origin];
    if (
      el.readOnly ||
      el.disabled ||
      expected !== text ||
      original?.field.deref() !== el ||
      original.start !== start ||
      original.end !== end
    )
      return { error: "Selection changed. Nothing replaced." };
    el.setRangeText(replacement, start, end, "select");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return { done: true };
  }
  if (action !== "read")
    return { error: "Original text field is no longer selected." };
  const selected = window.getSelection();
  if (!selected?.rangeCount || selected.isCollapsed)
    return { error: "Select some table text on a page first." };
  const range = selected.getRangeAt(0);
  const parent = range.commonAncestorContainer;
  const table = (
    parent.nodeType === 1 ? parent : parent.parentElement
  )?.closest("table");
  if (table) {
    const lines = [];
    for (const tr of table.rows) {
      const cells = Array.from(tr.cells).filter((cell) =>
        range.intersectsNode(cell),
      );
      if (!cells.length) continue;
      if (cells.some((cell) => cell.rowSpan !== 1 || cell.colSpan !== 1))
        return { error: "Merged cells require manual copy." };
      lines.push(
        cells
          .map((cell) => '"' + cell.innerText.replaceAll('"', '""') + '"')
          .join(","),
      );
    }
    if (lines.length) return { text: lines.join("\n"), editable: false };
  }
  return { text: selected.toString(), editable: false };
}
