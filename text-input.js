// A valid UTF-8 document needs no guess. Everything else needs either a
// Unicode signature or an explicit choice. Never silently insert U+FFFD.
import {
  euckr,
  shiftjis,
  gb18030,
  big5,
  windows1252,
  windows1251,
  windows1250,
  windows1253,
  windows1254,
  windows1255,
  windows1256,
  windows1258,
  windows874,
} from "iconv-lite/codecs";

const legacy = {
  cp949: euckr,
  shift_jis: shiftjis,
  gb18030: gb18030,
  big5: big5,
  "windows-1252": windows1252,
  "windows-1251": windows1251,
  "windows-1250": windows1250,
  "windows-1253": windows1253,
  "windows-1254": windows1254,
  "windows-1255": windows1255,
  "windows-1256": windows1256,
  "windows-1258": windows1258,
  "windows-874": windows874,
};
export const encodings = [
  "utf-8",
  ...Object.keys(legacy),
  "utf-16le",
  "utf-16be",
];
export function canonical(input) {
  if (typeof input !== "string") throw Error("Specify a text encoding.");
  const label = input.toLowerCase().trim();
  if (encodings.includes(label)) return label;
  const alias = {
    utf8: "utf-8",
    "euc-kr": "cp949",
    "windows-949": "cp949",
    euckr: "cp949",
    sjis: "shift_jis",
    "shift-jis": "shift_jis",
    "windows-31j": "shift_jis",
    gbk: "gb18030",
    utf16le: "utf-16le",
    utf16be: "utf-16be",
  };
  if (Object.hasOwn(alias, label)) return alias[label];
  throw Error("Unknown encoding. Use " + encodings.join(", ") + ".");
}
export class EncodingError extends Error {
  constructor(message, canChoose = false) {
    super(message);
    this.canChoose = canChoose;
  }
}
function signature(b) {
  if (
    (b[0] === 255 && b[1] === 254 && b[2] === 0 && b[3] === 0) ||
    (b[0] === 0 && b[1] === 0 && b[2] === 254 && b[3] === 255)
  )
    throw new EncodingError("Convert this UTF-32 document to UTF-8 first.");
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return "utf-8";
  if (b[0] === 0xff && b[1] === 0xfe) return "utf-16le";
  if (b[0] === 0xfe && b[1] === 0xff) return "utf-16be";
}
export function decodeText(bytes, choice, partial = false) {
  const bom = signature(bytes);
  const encoding = choice === undefined ? bom || "utf-8" : canonical(choice);
  if (bom && bom !== encoding)
    throw new EncodingError(
      "File signature indicates " +
        bom +
        ", conflicting with " +
        encoding +
        ".",
    );
  let text;
  try {
    if (Object.hasOwn(legacy, encoding)) {
      const codec = legacy[encoding];
      text = partial
        ? codec.getDecoder({ fatal: true }).write(bytes)
        : codec.decode(bytes, { fatal: true });
    } else
      text = new TextDecoder(encoding, { fatal: true }).decode(bytes, {
        stream: partial,
      });
    if (text.includes("\0")) throw Error("NUL");
  } catch {
    const hint = bom
      ? " Check the file for damage."
      : " Select the source encoding or convert the file to UTF-8 first.";
    throw new EncodingError(
      "Could not read as " + encoding + " without data loss." + hint,
      !bom,
    );
  }
  return { text, encoding, signed: !!bom };
}

export async function readTextFile(file, choice) {
  return decodeText(new Uint8Array(await file.arrayBuffer()), choice);
}
