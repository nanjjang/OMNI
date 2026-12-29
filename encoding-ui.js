import { decodeText, encodings, EncodingError } from "./text-input.js";
import { tr } from "./locale.js";

const $ = (id) => document.getElementById(id);
const regions = {
  cp949: ["Korean", "한국어"],
  shift_jis: ["Japanese", "일본어"],
  gb18030: ["Chinese, simplified", "중국어 간체"],
  big5: ["Chinese, traditional", "중국어 번체"],
  "windows-1252": ["Western European", "서유럽"],
  "windows-1251": ["Cyrillic", "키릴 문자"],
  "windows-1250": ["Central European", "중부 유럽"],
  "windows-1253": ["Greek", "그리스어"],
  "windows-1254": ["Turkish", "튀르키예어"],
  "windows-1255": ["Hebrew", "히브리어"],
  "windows-1256": ["Arabic", "아랍어"],
  "windows-1258": ["Vietnamese", "베트남어"],
  "windows-874": ["Thai", "태국어"],
};
export function encodingName(id) {
  return id === "cp949"
    ? "CP949 / EUC-KR"
    : id === "shift_jis"
      ? "Shift JIS"
      : id.startsWith("windows")
        ? "Windows" + id.slice(7)
        : id.toUpperCase();
}

// Skip a long ASCII prelude. A preview that cuts through a multibyte
// character is incomplete, not evidence that the entire file is unreadable.
function sample(bytes) {
  let first = 0;
  while (first < bytes.length && bytes[first] > 0 && bytes[first] < 128)
    first++;
  const start = Math.max(0, first - 90) & ~1;
  const end = Math.min(bytes.length, start + 4096);
  return { preview: bytes.subarray(start, end), partial: end < bytes.length };
}
function textElement(name, value) {
  const node = document.createElement(name);
  node.textContent = value;
  return node;
}
let cancelPrevious;
function promptEncoding(file, bytes, { batch = false, current } = {}) {
  const dialog = $("encodingDialog"),
    choices = $("encodingChoices"),
    apply = $("encodingApply"),
    message = $("encodingStatus");
  // A close event is queued for a later task. A new file can arrive first.
  if (dialog.open) return null;
  cancelPrevious?.();
  const { preview, partial } = sample(bytes);
  const { promise, resolve } = Promise.withResolvers();
  let selected;
  $("encodingFile").textContent = file.name;
  $("encodingAgain").hidden = !batch;
  $("encodingRest").checked = false;
  $("encodingReason").textContent = current
    ? tr(
        "Compare the original file in another encoding. Applying a change clears pinned examples.",
        "원본 파일을 다른 인코딩으로 확인하세요. 변경하면 고정한 예시가 해제됩니다.",
      )
    : tr(
        "This file did not open as UTF-8. Choose the preview that reads correctly, then check the whole file.",
        "UTF-8로 읽을 수 없어요. 글자가 바르게 보이는 미리보기를 선택한 뒤 파일 전체를 확인하세요.",
      );
  message.textContent = tr(
    "Only a sample is shown.",
    "일부 내용만 표시됩니다.",
  );
  message.classList.remove("failed");
  apply.disabled = true;
  const options = [];
  for (const id of encodings) {
    if (!current && id === "utf-8") continue;
    let text;
    try {
      text = decodeText(preview, id, partial).text;
    } catch {
      continue;
    }
    const item = document.createElement("button");
    item.type = "button";
    item.value = id;
    item.setAttribute("aria-pressed", "false");
    const region = regions[id] ? tr(...regions[id]) : "Unicode";
    const name = textElement("span", region);
    name.append(textElement("small", encodingName(id)));
    const code = textElement(
      "code",
      text
        .replace(/[\n\r\t]+/g, "  ")
        .trim()
        .slice(0, 195),
    );
    code.dir = "auto";
    item.append(name, code);
    item.onclick = () => {
      for (const button of choices.children)
        button.setAttribute("aria-pressed", String(button === item));
      selected = id;
      apply.disabled = id === current;
      message.classList.remove("failed");
      message.textContent =
        encodingName(id) +
        (id === current ? tr(" · current", " · 현재 사용 중") : "");
    };
    options.push(item);
  }
  if (!options.length)
    throw Error(
      tr(
        "No readable text. Try saving this file as UTF-8.",
        "읽을 수 있는 텍스트가 없어요. UTF-8로 다시 저장해 주세요.",
      ),
    );
  choices.replaceChildren(...options);
  if (current) options.find((o) => o.value === current)?.click();
  apply.onclick = () => {
    try {
      if (!selected || selected === current) return;
      const decoded = decodeText(bytes, selected);
      const result = { ...decoded, repeat: batch && $("encodingRest").checked };
      dialog.close();
      // Deliver the selected source before the next rule can be edited.
      finish(result);
    } catch {
      message.classList.add("failed");
      message.textContent = tr(
        "A later part of the file could not be read. Choose another encoding.",
        "파일 뒷부분을 읽을 수 없어요. 다른 인코딩을 선택하세요.",
      );
    }
  };
  function finish(result) {
    cancelPrevious = null;
    apply.onclick = dialog.onclose = null;
    choices.replaceChildren();
    $("encodingFile").textContent = "";
    resolve(result);
  }
  cancelPrevious = () => finish(null);
  dialog.onclose = () => {
    if (!dialog.open) finish(null);
  };
  dialog.showModal();
  choices.scrollTop = 0;
  return promise;
}
export async function openText(
  file,
  { current, isCurrent = () => true, batch = false, fallback } = {},
) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isCurrent()) return null;
  if (!current) {
    try {
      return decodeText(bytes);
    } catch (error) {
      if (!(error instanceof EncodingError) || !error.canChoose) throw error;
      if (fallback) {
        try {
          return decodeText(bytes, fallback);
        } catch (error) {
          if (!(error instanceof EncodingError) || !error.canChoose)
            throw error;
        }
      }
    }
  }
  return promptEncoding(file, bytes, { batch, current });
}
export function batchReader(signal) {
  let fallback;
  return async (file) => {
    const result = await openText(file, {
      batch: true,
      fallback,
      isCurrent: () => !signal.aborted,
    });
    if (!result) throw Error(tr("Cancelled", "취소됨"));
    if (result.repeat) fallback = result.encoding;
    return result;
  };
}
