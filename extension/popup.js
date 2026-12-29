import { tr } from "../locale.js";
import { selection } from "./selection.js";
const status = document.getElementById("selectionStatus");
const replace = document.getElementById("replace");
function empty(message) {
  document.getElementById("blank").click();
  status.textContent = message;
}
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
    empty(original.error);
    return;
  }
  const input = document.getElementById("raw");
  input.value = original.text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  status.textContent = original.editable
    ? tr(
        "Selection loaded. Review before replacing.",
        "선택한 내용을 불러왔습니다. 바꾸기 전에 결과를 확인하세요.",
      )
    : tr(
        "Page selection loaded. Use Copy result.",
        "선택한 내용을 불러왔습니다. 결과 복사를 이용하세요.",
      );
  if (window.omniResult() === null) {
    document.getElementById("rawView").click();
    const lines = document.getElementById("lines");
    lines.value = original.text;
    lines.oninput();
    status.textContent = tr(
      "Review the source or choose Extract for repeated lines.",
      "원본을 확인하세요. 반복되는 문장은 열 추출로 표를 만들 수 있어요.",
    );
  }
  if (!original.editable) return;
  replace.hidden = false;
  replace.onclick = async () => {
    try {
      const result = window.omniResult();
      if (result === null) throw Error("Resolve the highlighted rule first.");
      const answer = await run("write", original.text, result);
      status.textContent = answer.done
        ? tr("Selection replaced.", "선택한 내용을 바꿨습니다.")
        : tr(answer.error, "선택 영역이 달라져 변경하지 않았습니다.");
      replace.disabled = true;
    } catch {
      status.textContent = tr(
        "Could not replace selection. Copy manually.",
        "선택 영역을 바꿀 수 없습니다. 결과를 직접 복사하세요.",
      );
    }
  };
}
connect().catch(() =>
  empty(
    tr(
      "Select data on a regular webpage or paste it below.",
      "웹페이지에서 표를 선택하거나 아래에 붙여넣으세요.",
    ),
  ),
);
