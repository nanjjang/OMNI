// Only translate static interface nodes captured before user data is rendered.
const labels = {
  "Resume a project": "프로젝트 이어하기",
  "Send a review page": "검토 페이지 보내기",
  "Review Excel edits": "엑셀 수정 반영",
  "Merge attendance": "출석부 합치기",
  "Edit notes as a table": "메모를 표에서 편집",
  "Find in text": "원문에서 찾기",
  "Next fields": "다음 열",
  "Previous fields": "이전 열",
  "Updated line": "바뀔 원문",
  "Update notes": "원문 수정",
  "Save text file": "텍스트 파일 저장",
  "Edit a value to update the original text.":
    "표의 값을 누르면 원문도 함께 고칠 수 있어요.",
  "New cell value": "바꿀 값",
  "Open file": "파일 열기",
  "Try notes": "메모 예시",
  "Paste data": "붙여넣기",
  "Pasted text": "붙여 넣은 자료",
  "Read as": "읽기 형식",
  "First row": "첫 줄",
  "Check the text": "자료를 확인하세요",
  "Use in Studio": "스튜디오에서 열기",
  Headers: "열 이름",
  Data: "데이터",
  Excel: "엑셀",
  Guide: "가이드",
  "Make an interactive guide": "대화형 가이드 만들기",
  "Interactive guide": "대화형 가이드",
  "Guide editor": "가이드 편집기",
  Edit: "편집",
  Preview: "미리보기",
  "Choose the data": "데이터 선택",
  "Use records from": "데이터 위치",
  "Fields in the file": "포함할 열",
  "Card layout": "항목 구성",
  Cover: "표지",
  "Cover color": "표지 색상",
  "Guide preview": "가이드 미리보기",
  "Anyone with the file can read the included values.":
    "파일을 받은 누구나 포함된 값을 볼 수 있어요.",
  "Review & save": "확인 후 저장",
  "Review this guide": "저장할 내용 확인",
  Attendance: "출석부",
  "Scan QR passes": "패스 읽고 출석 확인",
  "Scan one pass": "패스 한 장 읽기",
  "Live camera preview": "실시간 카메라 미리보기",
  "Scan sample pass": "예시 패스 읽기",
  "Open image": "이미지 열기",
  "Video stays on this device. Closing the scanner stops the camera.":
    "영상은 이 기기에서만 처리해요. 창을 닫으면 카메라가 꺼져요.",
  "Type the QR value": "QR 값 직접 입력",
  "Check in": "출석",
  "Guest list": "참가자 명단",
  "Checked in": "출석 완료",
  "Filter arrivals": "출석 상태 선택",
  Waiting: "도착 전",
  "Find a guest": "참가자 찾기",
  "Open list": "명단 열기",
  Merge: "병합",
  "Save Excel": "엑셀 저장",
  "QR value": "QR 내용",
  "Anyone with this image can read this value.":
    "이미지를 받는 사람은 누구나 이 값을 볼 수 있어요.",
  "Mobile pass": "모바일 패스",
  "Show pass": "패스 열기",
  "Event check-in": "행사 체크인",
  "Only in this tab. Save your list before closing.":
    "이 탭에서만 유지돼요. 닫기 전에 명단을 저장하세요.",
  "Share form": "양식 공유",
  "Table view": "표 보기",
  Reset: "초기화",
  Entries: "명단",
  "Open inputs": "명단 열기",
  "Save inputs": "명단 저장",
  "Search entries": "명단 찾기",
  "Open with": "시작 화면",
  "Entry form": "입력 양식",
  "Entries stay in the recipient’s tab.":
    "입력한 값은 받는 사람의 탭에만 남아요.",
  "Set up fields": "항목 설정",
  "Choose what to ask for. Lists and starting codes will travel with the tool.":
    "각 항목의 입력 방식을 고르세요. 선택지와 시작 번호는 도구에 포함됩니다.",
  "Try the form": "양식 미리 보기",
  Clear: "지우기",
  "Values typed here will be discarded.": "여기서 입력한 값은 저장되지 않아요.",
  "Use these fields": "이 항목으로 적용",
  Rows: "행",
  "Visible fields": "표시할 열",
  "Find in results": "결과에서 찾기",
  "Previous match": "이전 검색 결과",
  "Output table": "결과 표",
  "Trace value": "값의 출처",
  "Trace a value": "값의 출처 찾기",
  "Select a part to follow it back.": "출처를 확인할 부분을 선택하세요.",
  "View rule": "규칙 보기",
  "Source row": "원본 행",
  "Review link": "연결 확인",
  "Unmatched keys": "불일치 기준값 저장",
  "Linked records": "연결 결과",
  "Link tables": "표 연결",
  Link: "연결",
  "Resolve a repeated key": "중복 기준값 해결",
  "Link two sheets": "시트 두 개 연결",
  "Change reference": "참조 표 바꾸기",
  "Bring in columns from another table": "다른 표에서 필요한 열을 가져오세요",
  "From this workbook": "이 통합 문서의 시트",
  "Open reference file": "참조 파일 열기",
  "Or paste a table with headers": "또는 열 이름과 함께 표를 붙여 넣으세요",
  "Use pasted table": "붙여넣은 표 사용",
  "Match using": "기준 열",
  "Case, spaces and leading zeros must match.":
    "대소문자, 공백과 앞자리 0까지 일치해야 해요.",
  "Bring over": "가져올 열",
  "Add these columns to the output": "결과에도 이 열 추가",
  "Unmatched only": "불일치만 보기",
  "Previous page": "이전 페이지",
  "Next page": "다음 페이지",
  "Leave added fields blank for unmatched rows":
    "일치하지 않는 행의 새 값은 비워 두기",
  "Edit visually": "결과 직접 편집",
  "Reset edits": "편집 초기화",
  "Choose a part to edit": "고칠 부분을 선택하세요",
  "Add field": "열 추가",
  "Add text": "문구 추가",
  "Move part left": "왼쪽으로 이동",
  "Move part right": "오른쪽으로 이동",
  "Remove part": "선택한 부분 삭제",
  Operations: "변환 순서",
  "Add step": "단계 추가",
  "This part uses the original value.": "원본 값을 그대로 사용합니다.",
  "Fixed text": "고정 문구",
  "Every record gets this text. It will be included in any shared tool.":
    "모든 행에 들어가는 문구입니다. 도구를 공유할 때도 함께 전달됩니다.",
  "View result and rule": "결과와 규칙 펼치기",
  "Review edits": "변경 미리보기",
  "Changes only": "변경만 보기",
  "Show problem row": "문제 행 보기",
  "Apply edits": "변경 적용",
  "Edit the result": "결과 직접 편집",
  "Save a workbook copy": "원본 서식으로 사본 저장",
  "Fill blanks": "빈칸 채우기",
  "Add a sheet": "새 시트 추가",
  "Result column": "결과 열",
  "Fill blanks in": "빈칸을 채울 열",
  "New sheet name": "새 시트 이름",
  "All output columns will be added as text. The existing sheets stay in place.":
    "기존 시트는 그대로 두고 모든 결과 열을 텍스트로 추가합니다.",
  "Previous changes": "이전 변경 사항",
  "Next changes": "다음 변경 사항",
  "Workbook preview": "통합 문서 미리보기",
  "Other sheets contain formulas. OMNI keeps them as written. Recalculate and check them in Excel.":
    "다른 시트의 수식이 그대로 유지됩니다. Excel에서 다시 계산해 확인하세요.",
  "The original file stays on your device.":
    "원본 파일은 이 기기에 그대로 남습니다.",
  "Download copy": "사본 다운로드",
  "Fill an Excel workbook": "엑셀 빈칸 채우기",
  "Example source": "예시 가져오기",
  "Find a rule by example": "예시로 규칙 찾기",
  "Find rule": "예시로 찾기",
  "Clear answers": "답 지우기",
  "Type the results you want, or paste a column of answers.":
    "원하는 결과를 입력하거나 여러 행의 답을 한 열로 붙여넣으세요.",
  "Add example": "예시 추가",
  "Enter a different result": "직접 다른 답 입력",
  "Pin and advance": "고정 후 다음 행",
  "Showing a limited set of rules. Add an example to narrow the search.":
    "일부 규칙만 표시합니다. 예시를 추가해 범위를 좁혀보세요.",
  "Write to": "저장할 곳",
  "Apply rule": "규칙 적용",
  "Source + new column": "원본에 새 열 추가",
  "Teach with rows": "예시로 규칙 찾기",
  "Review two tables": "두 표 비교",

  "Save changes file": "변경 파일 저장",
  "Current table": "현재 표",
  "Choose file": "파일 선택",
  "Additional source key": "원본 보조 기준 열",
  "Additional second key": "두 번째 표 보조 기준 열",
  "Filter differences": "변경 항목 필터",
  "Find a difference": "변경 항목 검색",
  Differences: "변경 항목",
  All: "전체",
  Edits: "변경",
  "Source only": "원본만",
  Incoming: "추가",
  Selected: "선택",
  "Select page": "이 페이지 선택",
  "Clear selection": "선택 해제",
  "Previous differences": "이전 변경 항목",
  "Next differences": "다음 변경 항목",
  "Save reviewed Excel": "선택 반영 후 Excel 저장",
  "All differences · CSV": "전체 차이 · CSV",
  "Side by side · Excel": "나란히 병합 · Excel",
  "Both ignore selections": "선택과 무관하게 전체 내보내기",
  "Choose text encoding": "문자 인코딩 선택",
  "Change text encoding": "문자 인코딩 변경",
  "Try the same encoding on later files that fail UTF-8":
    "다음 파일도 UTF-8로 읽지 못하면 같은 인코딩 시도",
  "Check & open": "확인 후 열기",
  "Use offline": "오프라인 사용",
  "Save a clean copy of Studio. Your rows, edits and rules stay out of the copy.":
    "입력한 데이터와 편집 내용, 규칙을 제외하고 스튜디오만 저장해요.",
  "In this browser": "이 브라우저에 저장",
  "Reopen this address offline. Updates replace only the app files. Clearing site data may remove the copy.":
    "오프라인에서도 같은 주소를 열 수 있어요. 업데이트 시 앱 파일만 바뀝니다. 사이트 데이터를 지우면 사본이 사라질 수 있어요.",
  "Save for offline use": "오프라인용으로 저장",
  "Check for updates": "업데이트 확인",
  "Install app": "앱 설치",
  "Remove copy": "사본 삭제",
  "One portable file": "HTML 파일로 보관",
  "Open omni.html on another device, even without a connection.":
    "다른 기기에서도 인터넷 없이 omni.html 파일을 열 수 있어요.",
  Tools: "도구",
  "Switch color theme": "색상 테마 전환",
  "Jump to": "바로 가기",
  Examples: "예시 선택",
  "Source table": "원본 표",
  "Source data": "원본 데이터",
  "Previous row": "이전 행",
  "Next row": "다음 행",
  "Edit selected record": "선택한 행 편집",
  "Find record": "행 검색",
  "Next match": "다음 검색 결과",
  "Column settings": "열 설정",
  "Insert operation": "적용할 함수",
  Rule: "규칙",
  "Output format": "결과 형식",
  "Expand output": "결과 확대",
  "Output preview": "결과 미리보기",
  "Second file": "두 번째 파일",
  "Search commands": "명령 검색",
  "Previous record": "이전 행",
  "Next record": "다음 행",
  "Previous flags": "이전 항목",
  "Next flags": "다음 항목",
  "Batch files": "일괄 처리할 파일",
  "Batch target": "일괄 저장 형식",
  "Target image format": "이미지 저장 형식",
  "Tool link": "도구 링크",
  "Commands (Ctrl / Cmd + K)": "명령 검색 (Ctrl / Cmd + K)",
  Theme: "테마",
  "Similar columns": "비슷한 두 열",
  "Replace selection": "선택 영역 바꾸기",
  "Choose a worksheet": "시트 선택",
  "Only visible worksheets are listed. Dates may appear as serial numbers.":
    "표시된 시트만 선택할 수 있습니다. 날짜는 일련번호일 수 있습니다.",
  "Worksheet name (optional)": "시트 이름 (선택 사항)",
  "Offline tool": "오프라인 도구",
  "Clear input": "입력 지우기",
  "Tool name": "도구 이름",
  "This tool link is incomplete or unsupported. The sample workspace is open.":
    "지원하지 않거나 불완전한 링크입니다. 예시 화면을 표시합니다.",
  "Anyone with the link can read the name and rules. The link may stay in your browser history.":
    "링크를 받은 사람은 이름과 규칙 전체를 볼 수 있습니다. 링크는 방문 기록에 남을 수 있어요.",
  "Copy link": "링크 복사",
  "Shared tool": "공유된 도구",
  "Review shared rules": "공유된 규칙 확인",
  "Copy CSV header": "CSV 열 이름 복사",
  "Current rules read .txt or .log files with the same line pattern.":
    "현재 규칙은 같은 형식의 .txt 또는 .log 파일에 적용됩니다.",
  "Line pattern": "텍스트 추출 규칙",
  "Switch to table": "표 모드로 전환",
  "Editing updates the original text in memory. Use one line per record. Pinned examples will be cleared.":
    "수정하면 작업 공간의 원문이 바뀌고 고정한 예시가 해제됩니다. 한 줄에 한 건씩 입력하세요.",
  Extract: "열 추출",
  "Extract columns": "열 추출",
  "Source lines": "원본 텍스트",
  "First nonempty line": "첫 번째 줄에서 값 선택",
  "Mark selection": "선택 영역 추가",
  "Clear fields": "선택 초기화",
  "Use table": "표로 가져오기",
  "Paste one record per line. Highlight each changing value in the sample and name the columns. Everything else must match exactly.":
    "한 줄에 한 건씩 붙여넣으세요. 예시에서 변하는 값을 각각 선택하고 열 이름을 정하세요. 그 외의 문자는 모든 행에서 같아야 합니다.",
  "Editing converts source text to quoted CSV and clears pinned examples. Original files stay unchanged.":
    "수정하면 표가 CSV로 바뀌고 고정한 예시가 초기화됩니다. 원본 파일은 변경되지 않습니다.",
  "Apply changes": "변경 적용",
  Compare: "표 비교",
  "Compare tables": "표 비교",
  "Match the original source to a second file using a unique key. Exact text only.":
    "두 표에서 값이 고유한 열을 하나씩 선택하세요. 문자열이 정확히 일치해야 합니다.",
  "Source key": "원본 기준 열",
  "Second key": "두 번째 기준 열",
  "One example": "예시 한 줄",
  "Every row.": "모든 행에 적용.",
  "Paste a table and type the result you want for one row.":
    "표를 붙여넣고 한 행의 결과를 입력하세요.",
  "Local workspace": "로컬 작업 공간",
  Table: "표",
  "Paste / edit": "붙여넣기",
  Column: "열 추가",
  New: "새 표",
  "Export mini app": "미니 앱 만들기",
  Recipes: "규칙 모음",
  Output: "결과",
  Commands: "명령 검색",
  "Processed on this device": "이 기기에서 처리합니다",
  "CSV and TSV guard formula prefixes":
    "CSV와 TSV는 수식 접두사를 이스케이프합니다",
  "Start with sample data or apply a recipe to matching fields.":
    "예시로 시작하거나 현재 표에 맞는 규칙을 적용하세요.",
  Undo: "실행 취소",
  Redo: "다시 실행",
  Inspect: "검사",
  Gallery: "갤러리",
  "Search gallery": "갤러리 검색",
  "Saved tools": "저장한 도구",
  "Save to gallery": "갤러리에 저장",
  "QR tool card": "도구 QR 카드",
  "QR card": "QR 카드",
  "Scan to open on the web, or drop the PNG into OMNI offline. Anyone who sees the card can read the rules.":
    "스캔하면 웹에서 열리고 PNG를 OMNI에 넣으면 오프라인에서도 열 수 있어요. 카드를 보는 누구나 규칙을 읽을 수 있습니다.",
  "Save PNG": "PNG 저장",
  "Read a tool card": "도구 카드 읽기",
  "Drop or paste a tool card": "도구 카드를 끌어놓거나 붙여넣으세요",
  "Choose a card image": "카드 이미지 선택",
  "PNG, JPEG or WebP": "PNG, JPEG 또는 WebP",
  "Open in new tab": "새 탭에서 열기",
  "Duplicate labels": "중복 라벨",
  "Different headers": "다른 열 이름",
  "Match columns": "열 연결",
  "Choose a source column for each field. This updates the rules and clears pinned examples. The table stays unchanged.":
    "규칙에 필요한 각 항목에 원본 열을 연결하세요. 규칙을 바꾸면 고정 예시는 지워지고 원본 표는 그대로 유지됩니다.",
  "Fields in the rules": "규칙에서 찾는 열",
  "Your columns": "내 표의 열",
  "Original rules": "처음 규칙 복원",
  Unlink: "연결 해제",
  "Reset matches": "연결 초기화",
  "Apply matches": "연결 적용",
  "Product codes": "상품 코드",
  "Pick part": "일부 추출",
  "Pick part of a cell": "셀에서 일부 추출",
  "Highlight text or choose a part below.":
    "직접 드래그하거나 아래에서 선택하세요.",
  "Source field": "원본 열",
  "Sample cell": "예시 셀",
  "Selection rules": "추출 규칙",
  "Then apply": "추가 변환",
  "Keep as is": "그대로 유지",
  Lowercase: "소문자로",
  Uppercase: "대문자로",
  "Trim spaces": "앞뒤 공백 제거",
  "URL slug": "주소용 문구",
  "URL encode": "URL 인코딩",
  "Digits only": "숫자만 남기기",
  "Live preview": "결과 미리보기",
  "View row": "해당 행 보기",
  Destination: "적용 위치",
  "New column": "새 열에 추가",
  "Insert at cursor": "커서 위치에 삽입",
  "Replace rule": "현재 규칙 교체",
  "Apply to all rows": "모든 행에 적용",
  "Visitor badges": "방문자 명찰",
  "Print studio": "인쇄 스튜디오",
  Labels: "라벨",
  Badge: "명찰",
  Parcel: "배송",
  Mini: "소형",
  Accent: "강조색",
  Header: "상단 문구",
  Headline: "제목",
  Details: "상세 내용",
  Code: "코드",
  "QR content": "QR에 넣을 값",
  Paper: "용지",
  "From row": "첫 행",
  "To row": "마지막 행",
  "Save HTML": "HTML 저장",
  "Print or PDF": "인쇄 또는 PDF",
  "Sheets include printed values and QR data. Use actual size and turn off browser headers.":
    "인쇄물에 실제 값과 QR 데이터가 들어갑니다. 배율은 100%로 맞추고 머리글과 바닥글을 끄세요.",
  "Include the label layout in HTML and links":
    "HTML과 링크에 라벨 디자인 포함",
  "Inspect output": "결과 검사",
  "No flags found": "주의할 항목이 없습니다",
  "Check that your rule gives the result you want.":
    "원하는 결과와 실제 출력이 일치하는지 확인하세요.",
  "The report includes rules, field names and record numbers.":
    "보고서에는 규칙과 열 이름, 행 번호가 포함됩니다.",
  Page: "페이지",
  "Output rules": "열별 규칙 보기",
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
  "On this device": "이 기기에서 처리 중",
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
  "The app includes these rules, column names and unmarked parts of a text pattern. Review them for private content.":
    "앱에는 아래 규칙과 열 이름, 추출 시 선택하지 않은 고정 문구가 포함됩니다. 개인정보가 없는지 확인하세요.",
  "Download HTML": "HTML 저장",
  "HTML table": "HTML 표",
};
export function initLocale() {
  const button = document.getElementById("lang");
  const nodes = [];
  const attributes = [];
  for (const node of document.querySelectorAll("[aria-label],[title]")) {
    for (const attr of ["aria-label", "title"]) {
      const en = node.getAttribute(attr);
      if (en && Object.hasOwn(labels, en)) attributes.push([node, attr, en]);
    }
  }
  for (const parent of document.querySelectorAll(
    "button,label,small,b,h1,h2,#guideEditor h3,#intake h3,#intakeTypeLabel,#noteLabel,#intakeJump,em,p,option,summary,#copyText,#headersText",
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
    for (const [node, attr, en] of attributes)
      node.setAttribute(attr, ko ? labels[en] : en);
    for (const [node, en] of nodes) node.data = ko ? labels[en] : en;
    document.getElementById("toolTitle").placeholder = ko
      ? "내 OMNI 도구"
      : "My OMNI tool";
    document.getElementById("batchSheet").placeholder = ko
      ? "첫 번째 표시 시트"
      : "First visible worksheet";
    raw.placeholder = ko
      ? "CSV, TSV, JSON 붙여넣기 또는 XLSX 끌어놓기"
      : placeholders[0];
    example.placeholder = ko
      ? "현재 행의 값으로 예시를 입력하세요"
      : placeholders[1];
    document.getElementById("find").placeholder = ko ? "행 검색" : "Find row";
    document.getElementById("query").placeholder = ko
      ? "명령 검색"
      : "Find a command";
    document.getElementById("userGuide").href =
      "https://github.com/nanjjang/OMNI/blob/main/" +
      (ko ? "GUIDE.ko.md" : "GUIDE.md");
    button.textContent = ko ? "EN" : "한국어";
  }
  apply(navigator.language.startsWith("ko"));
  button.onclick = () => apply(document.documentElement.lang !== "ko");
}
export function tr(en, ko) {
  return globalThis.document?.documentElement?.lang === "ko" ? ko : en;
}
