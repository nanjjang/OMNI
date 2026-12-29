import { readFileSync } from "node:fs";
import { canonical, decodeText, encodings } from "./text-input.js";
export const encodingHelp =
  "\nOptional prefix: --encoding <name>\n" + encodings.join(", ");
export function argumentsFor(args) {
  let encoding;
  if (args[0] === "--encoding") {
    encoding = canonical(args[1]);
    args = args.slice(2);
    if (args[0] === "serve")
      throw Error("Set X-OMNI-Encoding on each HTTP request.");
  }
  return { encoding, args };
}
export function readInput(path, encoding) {
  return decodeText(readFileSync(path || 0), encoding).text;
}
