// Only the same projection accepted by a review page can leave as a
// data-only request. Never forward other properties from an imported file.
import { checkPage, pageLimit, parseOriginalPage } from "./review-page-data.js";
import { tr } from "./locale.js";

export const readerUrl = "https://nanjjang.github.io/OMNI/#inbox";
export const requestName = "Request.omni.review.json";
export const isRequestFile = (name) =>
  /\.omni\.review(?: \(\d+\))?\.json$/i.test(name);

function project(page) {
  const { kind, version, lang, title, note, ids, keys, editable, rows } =
    checkPage(page);
  return { kind, version, lang, title, note, ids, keys, editable, rows };
}
function checkSize(bytes) {
  if (bytes > pageLimit)
    throw Error(
      tr(
        "Choose a request under 24 MB.",
        "24MB 이하의 검토 요청을 선택하세요.",
      ),
    );
}
export function requestText(page) {
  const text = JSON.stringify(project(page));
  checkSize(new TextEncoder().encode(text).byteLength);
  return text;
}
function wrongRequest() {
  throw Error(
    tr(
      "Choose the original OMNI request (.json) or review page (.html).",
      "보낸 검토 요청(.json)이나 검토 페이지(.html)를 선택하세요.",
    ),
  );
}
export async function readRequest(file) {
  checkSize(file.size);
  const html = /\.html?$/i.test(file.name);
  if (!html && !/\.json$/i.test(file.name)) wrongRequest();
  const bytes = await file.arrayBuffer();
  checkSize(bytes.byteLength);
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    wrongRequest();
  }
  // The caller supplies files as data. A page is never loaded from its
  // source URL. Only selected records are used to render a fresh local form.
  if (html) return project(parseOriginalPage(text));
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    wrongRequest();
  }
  if (data?.kind === "omni.reply")
    throw Error(
      tr(
        "That is a reply. Open it on the request it belongs to, or compare it with the current table.",
        "답장 파일이에요. 해당 검토 요청에서 열거나 현재 표와 비교해 주세요.",
      ),
    );
  if (data?.kind !== "omni.review") wrongRequest();
  return project(data);
}
