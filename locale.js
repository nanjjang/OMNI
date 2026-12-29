// Only translate static interface nodes captured before user data is rendered.
const labels = {
  Undo: "실행 취소",
  Redo: "다시 실행",
  Inspect: "검사",
  "First 80 flags shown. Select one to see the source. Full report contains rules and record numbers.":
    "처음 80건을 표시합니다. 항목을 선택하면 원본 행이 열립니다. 보고서에는 규칙과 행 번호가 포함됩니다.",
  "Download report": "보고서 저장",
  "HTML opens in a browser. Node CLI + API requires Node 22+ and runs trusted code on your computer.":
    "HTML은 브라우저에서 열 수 있어요. CLI와 API는 Node 22 이상에서 실행됩니다. 신뢰하는 코드만 실행하세요.",
  Batch: "일괄 변환",
  "Image fit": "이미지 압축",
  "Show it once": "한 줄로 시작해요",
  "Write one example. Turn every row into the same format.":
    "원하는 결과를 한 줄만 입력하면 나머지 행에도 같은 규칙을 적용해요.",
  "Open recipe": "규칙 열기",
  "Save recipe": "규칙 저장",
  "Export mini app ↗": "미니 앱 만들기 ↗",
  Source: "원본",
  "Try a sample": "예시 선택",
  "Launch list": "참가 명단",
  "Product links": "상품 링크",
  Import: "파일 열기",
  Transform: "변환",
  "Reset rules": "초기화",
  "Keep source": "원본 열 유지",
  "+ Column": "+ 열 추가",
  "Column name": "열 이름",
  "Pin example + next": "예시 고정 후 다음 행",
  "Clear examples": "고정 해제",
  "Example output": "원하는 결과",
  "Learned rule · editable": "추론한 규칙 · 직접 수정 가능",
  "Remove column": "열 삭제",
  Download: "저장",
  "Copy result": "결과 복사",
  Text: "텍스트",
  Close: "닫기",
  Cancel: "취소",
  "Batch conversion": "일괄 변환",
  "Apply current rules": "현재 규칙 적용",
  "Convert & download ZIP": "변환 후 ZIP 저장",
  "Up to 100 files · 50 MB total. Choose tables or still images. Your ZIP includes a report with original file names.":
    "표 또는 정지 이미지 최대 100개, 총 50MB까지 처리합니다. ZIP에 원본 파일명이 담긴 보고서가 포함됩니다.",
  "Fit an image to a limit": "이미지 용량 맞추기",
  "Fit image": "압축하기",
  "Download image": "이미지 저장",
  "Paste or choose a still PNG, WebP or JPEG. JPEG uses a white background. Animation and metadata are discarded.":
    "PNG, WebP, JPEG를 선택하거나 붙여넣으세요. JPEG는 흰 배경을 사용합니다. 애니메이션과 메타데이터는 사라집니다.",
  "Max size in KiB": "최대 크기(KiB)",
  "KiB per image": "이미지당 용량(KiB)",
  "Share the tool": "미니 앱 공유",
  "Only these rules and column names travel with the app. Check them for private literals. Original rows are excluded.":
    "아래 규칙과 열 이름만 앱에 포함됩니다. 원본 행은 제외되지만 고정 문구에 개인정보가 없는지 확인하세요.",
  "Download HTML": "HTML 저장",
  "HTML table": "HTML 표",
};
export function initLocale() {
  const button = document.getElementById("lang");
  const nodes = [];
  for (const parent of document.querySelectorAll(
    "button,label,small,b,h1,p,option",
  )) {
    for (const node of parent.childNodes)
      if (node.nodeType === 3 && Object.hasOwn(labels, node.data.trim()))
        nodes.push([node, node.data.trim()]);
  }
  const raw = document.getElementById("raw"),
    example = document.getElementById("example");
  const placeholders = [raw.placeholder, example.placeholder];
  function apply(ko) {
    document.documentElement.lang = ko ? "ko" : "en";
    for (const [node, en] of nodes) node.data = ko ? labels[en] : en;
    raw.placeholder = ko
      ? "CSV, TSV, JSON 붙여넣기 또는 XLSX 끌어놓기"
      : placeholders[0];
    example.placeholder = ko
      ? "현재 행의 값으로 예시를 입력하세요"
      : placeholders[1];
    button.textContent = ko ? "EN" : "한국어";
  }
  apply(navigator.language.startsWith("ko"));
  button.onclick = () => apply(document.documentElement.lang !== "ko");
}
export function tr(en, ko) {
  return document.documentElement.lang === "ko" ? ko : en;
}
