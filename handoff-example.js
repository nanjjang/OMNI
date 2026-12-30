import { tr } from "./locale.js";
import { reviewPage, replyText, parseReply } from "./review-page-data.js";
import { reviewHTML } from "./review-page-file.js";

// The sender now has 6 packages. The reviewer saw 5 and requested 8.
// A separate change from A1 to B3 affects both pickup fields.
export function pickupReply(table) {
  const idx = table.keys.indexOf("Order"),
    qty = table.keys.indexOf("Units");
  const indices = ["0007", "0460", "0498"].map((id) =>
    table.rows.findIndex((r) => r[idx] === id),
  );
  const rows = table.rows.slice();
  const target = indices[1];
  rows[target] = rows[target].slice();
  rows[target][qty] = "5";
  const page = reviewPage(
    { ...table, rows },
    {
      lang: tr("en", "ko"),
      title: tr("Morning pickup", "오전 수령 확인"),
      note: tr(
        "Confirm the quantity and desk for each order.",
        "주문마다 수량과 수령 창구를 확인해 주세요.",
      ),
      ids: ["Order"],
      context: ["City"],
      editable: ["Units", "Desk"],
      indices,
    },
  );
  const row = new Map([
    [page.keys.indexOf("Units"), "8"],
    [page.keys.indexOf("Desk"), "B3"],
  ]);
  const changes = replyText(page, new Map([[1, row]]));
  const original = new File([reviewHTML(page)], "Pickup-Review.html", {
    type: "text/html",
  });
  const incoming = new File([changes], "Pickup-Reply.json", {
    type: "application/json",
  });
  return {
    original: { page, name: original.name, file: original },
    incoming: {
      reply: parseReply(changes),
      name: incoming.name,
      file: incoming,
    },
  };
}
