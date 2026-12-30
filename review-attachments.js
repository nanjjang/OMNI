import { tr } from "./locale.js";
import { parseReply, replyLimit } from "./review-page-data.js";
import { readRequest } from "./review-request.js";
import { readReviewFile } from "./review-workbook.js";
import { reviewChanges, reviewReply } from "./notes-review.js";

export async function readExchange(file, slot) {
  const { name } = file;
  if (/\.xlsx$/i.test(name)) return readReviewFile(file);
  if (slot === "Old") return { name, page: await readRequest(file) };
  if (!/\.json$/i.test(name))
    throw Error(
      tr(
        "Choose a returned .xlsx or OMNI reply (.json).",
        "받은 .xlsx 파일이나 OMNI 답장(.json)을 선택하세요.",
      ),
    );
  if (file.size > replyLimit)
    throw Error(
      tr("Choose a reply up to 16 MB.", "16MB 이하의 답장을 선택하세요."),
    );
  const text = new TextDecoder("utf-8", { fatal: true }).decode(
    await file.arrayBuffer(),
  );
  return { name, reply: parseReply(text) };
}
export function compareExchange(current, incoming, ids, original) {
  if (original && !!incoming.reply !== !!original.page)
    throw Error(
      tr(
        "Pair a reply with the original request you sent, or choose two workbooks.",
        "답장에는 보낸 검토 요청을, 엑셀 수정본에는 보낸 엑셀 파일을 선택하세요.",
      ),
    );
  return incoming.reply
    ? reviewReply(current, incoming.reply, ids, original?.page)
    : reviewChanges(current, incoming.table, ids, original?.table);
}
