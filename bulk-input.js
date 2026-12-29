// Chromium can lay out every line separately during a multiline insertion.
// Intercept only large, explicit insertions into one of our text inputs.
// Preserve ordinary typing, replacements of small selections and IME events.
export function bulkInput(field, afterReplace) {
  function insert(event, text) {
    if (!event.cancelable || !text || !/^(?:[^\n]*\n){40}/.test(text)) return;
    event.preventDefault();
    const whole =
      field.selectionStart === 0 && field.selectionEnd === field.value.length;
    if (whole) {
      // Avoid laying out a giant text area before switching to paged rows.
      if (afterReplace) field.hidden = true;
      field.value = text;
    } else
      field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    if (whole) afterReplace?.();
  }
  field.addEventListener("paste", (event) =>
    insert(event, event.clipboardData?.getData("text/plain")),
  );
  field.addEventListener("beforeinput", (event) => {
    if (event.inputType === "insertText" && !event.isComposing)
      insert(event, event.data);
  });
}
