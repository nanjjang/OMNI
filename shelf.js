import { makeLink, parseLink } from "./share.js";
import { tr } from "./locale.js";

const prefix = "omni:tool:1:";
function stored() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  return keys.sort().reverse();
}
export function recall() {
  const result = [];
  for (const key of stored()) {
    const raw = localStorage.getItem(key);
    let tool;
    try {
      tool = parseLink(raw);
    } catch {
      tool = null;
    }
    result.push({ key, tool });
  }
  return result;
}
export function removeTool(key) {
  if (key.startsWith(prefix)) localStorage.removeItem(key);
}
// Store the same reviewed and validated fragment as a public link. No
// automatic saving, no table snapshot, and no preference or user identifier.
export function saveHere(tool) {
  let fragment;
  try {
    fragment = makeLink(tool, "");
  } catch {
    throw Error(
      tr(
        "Use an HTML file for this tool.",
        "이 도구는 HTML 파일로 저장하세요.",
      ),
    );
  }
  const keys = stored();
  const existing = keys.find((key) => localStorage.getItem(key) === fragment);
  if (existing) return false;
  if (
    !confirm(
      tr(
        "Save this tool in this browser profile? The name, rules, form settings and any included layout can be read by other people using this profile and scripts on this site. Check the fixed text for private details.",
        "이 브라우저 프로필에 도구를 저장할까요? 이 프로필을 함께 쓰는 사람과 이 사이트의 스크립트는 이름, 규칙, 양식 설정과 포함된 디자인을 읽을 수 있어요. 고정 문구에 개인정보가 있는지 확인하세요.",
      ),
    )
  )
    return null;
  const key =
    prefix +
    Date.now().toString(36) +
    "-" +
    crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  localStorage.setItem(key, fragment);
  return true;
}
