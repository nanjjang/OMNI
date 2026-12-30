// A QR contains the actual request or reply, never a URL. A short ID
// groups parts in one showing. It does not identify or authenticate anyone.
import { zlibSync, unzlibSync } from "fflate";
import { encode } from "uqr";
import { tr } from "./locale.js";

const single = 464,
  chunk = 320,
  maxParts = 24,
  limit = 48 * 1024;
const role = (kind) =>
  kind === "request" ? "REQUEST" : kind === "reply" ? "REPLY" : bad();
function bad() {
  throw Error(
    tr(
      "Cannot read this code. Try another image or the original JSON file.",
      "코드를 읽지 못했어요. 다른 이미지나 원본 JSON 파일을 사용하세요.",
    ),
  );
}
function large() {
  throw Error(
    tr(
      "This needs more room. Save the JSON file instead.",
      "QR에 담기에는 자료가 커요. JSON 파일로 저장하세요.",
    ),
  );
}
function base64(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function reviewCodes(kind, payload) {
  if (typeof payload !== "string" || !payload) bad();
  if (payload.length > limit) large();
  const bytes = new TextEncoder().encode(payload);
  if (bytes.length > limit) large();
  const packed = base64(zlibSync(bytes, { level: 9 }));
  const width = packed.length > single ? chunk : single;
  const count = Math.ceil(packed.length / width);
  if (count > maxParts) large();
  const id = base64(crypto.getRandomValues(new Uint8Array(6)));
  const prefix = "OMNI:" + role(kind) + ":1:" + id + ":";
  return Array.from(
    { length: count },
    (_, n) =>
      prefix +
      (n + 1) +
      ":" +
      count +
      ":" +
      packed.slice(n * width, n * width + width),
  );
}
export function reviewMatrix(code, minVersion = 1) {
  return encode(code, { border: 4, ecc: "M", minVersion, maxVersion: 18 }).data;
}
function restore(text) {
  const result = new Uint8Array(limit + 1);
  try {
    const packed = Uint8Array.from(
      atob(text.replaceAll("-", "+").replaceAll("_", "/")),
      (ch) => ch.charCodeAt(0),
    );
    if (packed.length < 7 || base64(packed) !== text) bad();
    const raw = unzlibSync(packed, { out: result });
    if (!raw.length || raw.length >= result.length) bad();
    // The inflater does not validate zlib trailers. Check the data before
    // passing a reconstructed file to the same parser used for attachments.
    const trailer = zlibSync(raw, { level: 0 }).subarray(-4);
    if (!trailer.every((v, i) => packed[packed.length - 4 + i] === v)) bad();
    return new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    bad();
  }
}

export function reviewCollector(kind) {
  const expected = role(kind);
  let id = null,
    total = 0;
  const parts = new Map();
  function clear() {
    id = null;
    total = 0;
    parts.clear();
  }
  function add(value) {
    if (typeof value !== "string" || value.length > 510) bad();
    const match =
      /^OMNI:(REQUEST|REPLY):1:([A-Za-z0-9_-]{8}):([1-9]\d?):([1-9]\d?):([A-Za-z0-9_-]+)$/.exec(
        value,
      );
    if (!match) bad();
    const [, type, session, seq, size, body] = match;
    if (type !== expected)
      throw Error(
        expected === "REQUEST"
          ? tr(
              "This is a reply. Scan a request here.",
              "답장 QR이에요. 여기서는 요청 QR을 읽어 주세요.",
            )
          : tr(
              "This is a request. Scan a reply here.",
              "요청 QR이에요. 여기서는 답장 QR을 읽어 주세요.",
            ),
      );
    const number = +seq,
      count = +size;
    if (
      count > maxParts ||
      number > count ||
      body.length > (count === 1 ? single : chunk) ||
      (number < count && body.length !== chunk)
    )
      bad();
    if (id !== null && (session !== id || count !== total))
      throw Error(
        tr(
          "A different set of codes. Finish this set or reset the scanner.",
          "다른 묶음의 QR이에요. 현재 묶음을 마치거나 초기화하세요.",
        ),
      );
    if (parts.has(number) && parts.get(number) !== body) bad();
    id = session;
    total = count;
    parts.set(number, body);
    const received = Array.from({ length: total }, (_, i) => parts.has(i + 1));
    if (parts.size < total) return { received, count: parts.size, total };
    try {
      const data = Array.from({ length: total }, (_, i) =>
        parts.get(i + 1),
      ).join("");
      return { text: restore(data), received, count: total, total };
    } finally {
      clear();
    }
  }
  return {
    add,
    clear,
    get count() {
      return parts.size;
    },
  };
}
