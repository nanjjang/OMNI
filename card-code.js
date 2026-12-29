import { encode } from "uqr";
import { readCode, scanImage } from "./qr-reader.js";
import { makeLink, parseLink } from "./share.js";

// The visible QR is the only payload. No PNG metadata, stored document,
// hidden row data or arbitrary address is needed to open the tool offline.
const host = "https://nanjjang.github.io/OMNI/";
export function toolCode(tool) {
  const url = makeLink(tool, host);
  const matrix = encode(url, { border: 4, ecc: "M", maxVersion: 22 });
  return { url, ...matrix };
}
export function readToolCode(pixels) {
  const value = readCode(pixels);
  if (value == null) return null;
  if (!value.startsWith(host + "#tool=")) throw Error("unsupported");
  return parseLink(value.slice(host.length));
}

export const scanCard = (file) => scanImage(file, readToolCode);
