import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewPage, replyText } from "../review-page-data.js";
import { readExchange, compareExchange } from "../review-attachments.js";
import { readRequest, requestText, requestName } from "../review-request.js";
import { applyReview } from "../notes-review.js";

// A request and a reply are both JSON attachments. Mixing them up or
// silently accepting a damaged UTF-8 ID could approve the wrong cell.
test("Data-only requests and replies are not interchangeable, even when renamed", async () => {
  const original = {
    keys: ["Order", "Place", "Internal"],
    rows: [
      ["0042", "서울", "Staff only"],
      ["42", "홍대", "Hold shipment"],
    ],
  };
  const page = reviewPage(original, {
    ids: ["Order"],
    editable: ["Place"],
    indices: [0],
    lang: "ko",
    title: "배송지 확인",
  });
  const encoded = requestText({ ...page, attachment: original });
  assert.doesNotMatch(encoded, /Staff only|홍대|Internal/);
  const fromDisk = new File(["\uFEFF" + encoded], "from my colleague.json");
  const request = await readExchange(fromDisk, "Old");
  const text = replyText(request.page, new Map([[0, new Map([[1, "부산"]])]]));
  const returned = new File([text], requestName);
  await assert.rejects(readExchange(returned, "Old"), /is a reply/);
  await assert.rejects(readExchange(fromDisk, "New"), /is a request/);
  const broken = Buffer.from(encoded);
  broken[broken.indexOf("0042")] = 0xff;
  await assert.rejects(
    readRequest(new File([broken], requestName)),
    /original/,
  );
  const reply = await readExchange(returned, "New");
  const review = compareExchange(
    { kind: "grid", table: original },
    reply,
    ["Order"],
    request,
  );
  assert.deepEqual(applyReview(review, new Set([0])).table.rows, [
    ["0042", "부산", "Staff only"],
    original.rows[1],
  ]);
});
