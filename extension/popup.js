import { selection } from "./selection.js";
const status = document.getElementById("selectionStatus");
const replace = document.getElementById("replace");
async function connect() {
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true });
  async function run(...args) {
    const [reply] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: selection,
      args,
    });
    if (!reply?.result) throw Error("No selection");
    return reply.result;
  }
  const original = await run("read");
  if (original.error) {
    status.textContent = original.error;
    return;
  }
  const input = document.getElementById("raw");
  input.value = original.text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  status.textContent = original.editable
    ? "Selection loaded. Review before replacing."
    : "Page selection loaded. Use Copy result.";
  if (!original.editable) return;
  replace.hidden = false;
  replace.onclick = async () => {
    try {
      const result = window.omniResult();
      if (result === null) throw Error("Resolve the highlighted rule first.");
      const answer = await run("write", original.text, result);
      status.textContent = answer.done ? "Selection replaced." : answer.error;
      replace.disabled = true;
    } catch {
      status.textContent = "Could not replace selection. Copy manually.";
    }
  };
}
connect().catch(
  () =>
    (status.textContent =
      "Select data on a regular webpage or paste it below."),
);
