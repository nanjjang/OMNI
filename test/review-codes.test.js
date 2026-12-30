import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewCodes, reviewCollector } from "../review-codes.js";
import { reviewPage } from "../review-page-data.js";
import { requestText, readRequest, requestName } from "../review-request.js";

const agenda = {
  keys: ["Registration", "Room"],
  rows: Array.from({ length: 170 }, (_, i) => [
    String(i).padStart(6, "0"),
    "실습실 " + (i + 1) + " · 受け取り",
  ]),
};
const page = reviewPage(agenda, {
  title: "Workshop",
  lang: "ko",
  ids: ["Registration"],
  editable: ["Room"],
  indices: agenda.rows.map((_, i) => i),
});

// The camera might join halfway through a loop. Missing, repeated and
// unrelated frames must neither advance the wrong session nor drop data.
test("A shuffled scan accepts a repeat and rejects mixed sets until the missing part arrives", async () => {
  const codes = reviewCodes("request", requestText(page));
  assert.ok(codes.length > 2, "exercise requires a multi-code request");
  const collector = reviewCollector("request");
  const last = codes.pop();
  collector.add(last);
  collector.add(last);
  const other = reviewCodes(
    "request",
    requestText({ ...page, title: "Other" }),
  );
  assert.throws(() => collector.add(other[0]), /different set/);
  const first = codes.shift();
  for (const code of codes.reverse())
    assert.equal(collector.add(code).text, undefined);
  const { text } = collector.add(first);
  const result = await readRequest(new File([text], requestName));
  assert.deepEqual(result, page);
});

test("A damaged transfer cannot create a partial request or block the next clean scan", () => {
  const text = requestText(page),
    codes = reviewCodes("request", text),
    reader = reviewCollector("request");
  const last = codes.at(-1);
  const corrupted =
    last.slice(0, -3) + (last.at(-3) === "A" ? "B" : "A") + last.slice(-2);
  for (const c of codes.slice(0, -1)) reader.add(c);
  assert.throws(() => reader.add(corrupted));
  assert.equal(codes.map(reader.add).at(-1).text, text);
});
