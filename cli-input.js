import { readFileSync } from "node:fs";
import { canonical, decodeText, encodings } from "./text-input.js";
export const encodingHelp =
  "\nOptional prefixes: --encoding <name> and --reference <file> for linked recipes\n" +
  encodings.join(", ");
export function argumentsFor(args) {
  let encoding, reference;
  while (args[0] === "--encoding" || args[0] === "--reference") {
    const [key, value] = args;
    if (!value || value.startsWith("--"))
      throw Error("Provide a value after " + key + ".");
    if (key === "--encoding") encoding = canonical(value);
    else reference = value;
    args = args.slice(2);
  }
  if (encoding && args[0] === "serve")
    throw Error("Set X-OMNI-Encoding on each HTTP request.");
  if (reference && ["serve", "teach", "check", "apply"].includes(args[0]))
    throw Error(
      "Use --reference only when converting a table. The HTTP API takes both tables in the request.",
    );
  return { encoding, reference, args };
}
export function readInput(path, encoding) {
  return decodeText(readFileSync(path || 0), encoding).text;
}
