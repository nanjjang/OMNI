import { openBook, workbook } from "./xlsx.js";
import { checkedTable } from "./engine.js";
import { tr } from "./locale.js";
import { reviewSheet } from "./notes-review.js";

// Only the editing workflow is this strict. A date serial or rounded
// number must not silently become a proposed replacement for literal text.
export async function readReviewFile(file) {
  if (!/\.xlsx$/i.test(file.name))
    throw Error(
      tr("Choose a .xlsx workbook.", "엑셀(.xlsx) 파일을 선택하세요."),
    );
  try {
    const book = await openBook(file);
    const [keys, ...rows] = book.select(null, { review: true });
    const table = checkedTable(keys || [], rows);
    return { table, name: file.name };
  } catch (e) {
    const message = String(e.message);
    const pos = message.match(/^Expected text at ([A-Z]+\d+)/);
    if (pos)
      throw Error(
        tr(
          "Cell " +
            pos[1] +
            " contains a number, date or other non-text value. Use the text-formatted review file to preserve leading zeros and times.",
          pos[1] +
            " 셀이 텍스트가 아니에요. 앞자리 0과 시각을 보존하려면 검토용 파일에 텍스트로 입력하세요.",
        ),
      );
    if (/Formula|error cell/.test(message))
      throw Error(
        tr(
          "Remove formulas and error cells. The review needs the actual text.",
          "수식이나 오류가 있는 셀은 검토할 수 없어요. 실제 텍스트로 바꿔 주세요.",
        ),
      );
    if (/merged|visible worksheet/.test(message))
      throw Error(
        tr(
          "Use one worksheet without merged cells, hidden rows or hidden columns.",
          "시트 하나에 데이터를 모아 주세요. 셀 병합을 해제하고 숨긴 행과 열을 표시해 주세요.",
        ),
      );
    if (/MB|500,000/.test(message))
      throw Error(
        tr(
          message,
          "16MB, 압축 해제 후 32MB, 50만 칸 이내의 파일을 사용하세요.",
        ),
      );
    if (/headers|header and/.test(message))
      throw Error(
        tr(
          "Keep one header per column and include at least one record.",
          "각 열에 서로 다른 이름을 붙이고 한 행 이상 포함하세요.",
        ),
      );
    throw Error(
      tr(
        "Could not read that workbook. Save a new .xlsx with one sheet of text.",
        "파일을 읽지 못했어요. 텍스트 시트 하나를 담은 새 엑셀 파일을 저장해 주세요.",
      ),
    );
  }
}

// One local time correction, two incoming edits and an independent change
// to the same room. The demo exercises the actual worksheet writer & reader.
export async function exampleFiles(table) {
  const [time, , room, code] = table.keys;
  const base = reviewSheet(table, [code], [room, time]);
  base.rows[0][2] = "08:50";
  base.rows[2][1] = tr("Rain garden", "빗물 정원");
  const modified = {
    keys: [room, code, time],
    rows: [
      [tr("Roof terrace", "옥상 테라스"), "0136", "14:10"],
      [tr("Lab 2", "실험실 2"), "0058", "09:55"],
      [base.rows[0][1], "0042", "08:50"],
    ],
  };
  async function prepare(data, name) {
    const file = new File([workbook(data)], name, {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    return { ...(await readReviewFile(file)), file };
  }
  return Promise.all([
    prepare(modified, "Returned.xlsx"),
    prepare(base, "Original.xlsx"),
  ]);
}
