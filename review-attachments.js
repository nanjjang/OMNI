import { tr } from "./locale.js";
import {
  parseReply,
  parseOriginalPage,
  pageLimit,
  replyLimit,
} from "./review-page-data.js";
import { readReviewFile } from "./review-workbook.js";
import { reviewChanges, reviewReply } from "./notes-review.js";

export async function readExchange(file, slot) {
  const { name } = file;
  if (/\.xlsx$/i.test(name)) return readReviewFile(file);
  const reply = slot === "New";
  if (reply ? !/\.json$/i.test(name) : !/\.html?$/i.test(name))
    throw Error(
      reply
        ? tr(
            "Choose a returned .xlsx or OMNI reply (.json).",
            "받은 .xlsx 파일이나 OMNI 답장(.json)을 선택하세요.",
          )
        : tr(
            "Use the original .xlsx or .html file you sent.",
            "보냈던 .xlsx 또는 .html 파일을 선택하세요.",
          ),
    );
  if (file.size > (reply ? replyLimit : pageLimit))
    throw Error(
      tr(
        "The file is too large. Use up to 16 MB for replies or 24 MB for pages.",
        "답장은 16MB, 검토 페이지는 24MB까지 열 수 있어요.",
      ),
    );
  const text = new TextDecoder("utf-8", { fatal: true }).decode(
    await file.arrayBuffer(),
  );
  return reply
    ? { name, reply: parseReply(text) }
    : { name, page: parseOriginalPage(text) };
}
export function compareExchange(current, incoming, ids, original) {
  if (original && !!incoming.reply !== !!original.page)
    throw Error(
      tr(
        "Pair a reply with its original HTML page, or choose two workbooks.",
        "답장에는 보낸 HTML 페이지를, 엑셀 수정본에는 보낸 엑셀 파일을 선택하세요.",
      ),
    );
  return incoming.reply
    ? reviewReply(current, incoming.reply, ids, original?.page)
    : reviewChanges(current, incoming.table, ids, original?.table);
}
