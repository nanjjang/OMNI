// Generate both sets with demo-notes.js first. The Excel files, text and
// programmes in the archive are actual downloads from the standalone build.
import { zipSync, strToU8 } from "fflate";
import { readFileSync, writeFileSync } from "node:fs";

const files = {
  "OMNI.html": readFileSync("dist/index.html"),
  "LICENSE.txt": readFileSync("LICENSE"),
  "NOTICE.txt": readFileSync("NOTICE"),
};
for (const lang of ["ko", "en"]) {
  for (const name of [
    "Start.txt",
    "Updated.txt",
    "Schedule.xlsx",
    "Programme.html",
  ])
    files[lang + "/" + name] = readFileSync(
      "work/notes-film-" + lang + "/" + name,
    );
}
files["READ-ME.txt"] = strToU8(
  [
    "OMNI    /    One room changes",
    "",
    "Extract the ZIP. Open OMNI.html in your browser with JavaScript enabled. You can go offline.",
    "1. Click Paste data. Paste the contents of en/Start.txt. Each blank line starts a new workshop.",
    "2. In the 09:45 row, choose East studio. Check line 6. Type Lab 2 and click Update notes.",
    "3. Click TXT and compare your copy with en/Updated.txt. Only the second East studio changes.",
    "4. Save Excel and compare with en/Schedule.xlsx. Code 0058 still has two leading zeros.",
    "5. Choose Guide. Tick Time, Session and Room. Leave Code off. Set Session as the title field.",
    "6. Preview, review the fields and save the HTML. Open en/Programme.html to see an example.",
    "",
    "Use your own notes by keeping the same field names on each card. Paste data to start again.",
    "Check all fields and rows before sharing. The guide contains readable text.",
    "",
    "OMNI    /    수업 한 곳만 옮기기",
    "",
    "압축을 풀고 스크립트가 허용된 브라우저에서 OMNI.html을 여세요. 인터넷 없이도 됩니다.",
    "1. 붙여넣기를 누른 뒤 ko/Start.txt의 내용을 붙여 넣으세요. 수업 사이는 한 줄씩 비워 두세요.",
    "2. 09:45 수업의 동쪽 작업실을 누르세요. 6번째 줄인지 확인하고 실험실 2를 입력한 뒤 원문 수정을 누르세요.",
    "3. TXT로 저장하고 ko/Updated.txt와 비교하세요. 두 번째 동쪽 작업실만 바뀝니다.",
    "4. 엑셀로 저장하고 ko/Schedule.xlsx와 비교해 보세요. 번호 0058의 0 두 개가 남아 있어요.",
    "5. 가이드에서 시각, 수업, 장소만 고르세요. 번호는 빼고 제목에 수업을 지정하세요.",
    "6. 미리보기에서 항목을 확인하고 HTML로 저장하세요. ko/Programme.html은 완성된 예시예요.",
    "",
    "같은 항목으로 작성한 내 메모로도 해 보세요. 순서가 달라도 괜찮아요.",
    "공유할 때는 열과 행을 꼭 확인하세요. 가이드에 들어간 내용은 파일을 받은 누구나 읽을 수 있어요.",
    "",
    "github.com/nanjjang/OMNI    ·    MIT",
    "",
  ].join("\r\n"),
);
writeFileSync(
  "work/OMNI-Notes-Kit.zip",
  zipSync(files, { level: 6, mtime: new Date(2026, 3, 15, 9, 0) }),
);
