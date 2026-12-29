// Pack the same offline apps, pass PNGs and sheets shown in the two films.
// Run demo-entry.js and both locales of demo-arrivals.js --proof first.
import { zipSync, strToU8 } from "fflate";
import { readFileSync, writeFileSync } from "node:fs";
const files = {};
for (const lang of ["ko", "en"]) {
  const film = "work/arrivals-film-" + lang + "/";
  const app = "work/Event-Check-In" + (lang === "ko" ? "-ko" : "") + ".html";
  const add = (name, source) =>
    (files[lang + "/" + name] = readFileSync(source));
  add("Attendance.html", app);
  for (const name of ["Desk-A.xlsx", "Desk-B.xlsx", "Both.xlsx"])
    add(name, film + name);
  add("A-003.png", film + "maya.png");
}
files["READ-ME.txt"] = strToU8(
  "OMNI    /    Two desks\r\n\r\n" +
    "All guests and times in these examples are fictional. Keep each language together.\r\n" +
    "1. Extract the ZIP and open en/Attendance.html in a browser. You can go offline.\r\n" +
    "2. Under Entries choose Open attendance and open Desk-B.xlsx. Confirm Open list.\r\n" +
    "3. Choose Open image and select A-003.png. Maya is already on the list. Two people.\r\n" +
    "4. Choose Merge and select Desk-A.xlsx. Review the earlier visit for Maya.\r\n" +
    "5. Merge, save Excel and compare with Both.xlsx. Three guests are checked in.\r\n" +
    "The screen uses local time. The exported times use UTC. A-003 keeps 00:15 UTC.\r\n" +
    "A QR value can be copied. Verify identity separately when it matters.\r\n\r\n" +
    "OMNI    /    두 접수대\r\n\r\n" +
    "예시 명단과 시간은 모두 가상입니다. 같은 언어 폴더의 파일끼리 사용하세요.\r\n" +
    "1. 압축을 풀고 ko/Attendance.html을 브라우저로 여세요. 인터넷 없이도 됩니다.\r\n" +
    "2. 명단 아래 출석부 열기를 누르고 Desk-B.xlsx 파일을 선택한 뒤 명단 열기를 누르세요.\r\n" +
    "3. 이미지 열기로 A-003.png를 읽으세요. 김하늘 님은 이미 출석해 인원은 두 명 그대로예요.\r\n" +
    "4. 병합에서 Desk-A.xlsx를 고르세요. 김하늘 님의 이른 기록을 확인하세요.\r\n" +
    "5. 병합을 누른 뒤 엑셀로 저장해 Both.xlsx와 비교하세요. 세 명이 출석해요.\r\n" +
    "화면은 기기의 현지 시각, 엑셀은 UTC입니다. A-003은 00:15 UTC, 한국 시각 09:15로 남아요.\r\n" +
    "QR 값은 복사할 수 있어요. 신원 확인이 필요하면 별도로 진행하세요.\r\n\r\n" +
    "github.com/nanjjang/OMNI\r\n",
);
files["LICENSE.txt"] = readFileSync("LICENSE");
files["NOTICE.txt"] = readFileSync("NOTICE");
writeFileSync(
  "work/OMNI-Arrival-Kit.zip",
  zipSync(files, { level: 6, mtime: new Date(2026, 3, 15, 9, 0) }),
);
