export const ops = {
  raw: (s) => s,
  upper: (s) => s.toUpperCase(),
  lower: (s) => s.toLowerCase(),
  trim: (s) => s.trim(),
  slug: (s) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, ""),
  url: (s) => encodeURIComponent(s),
  digits: (s) => s.replace(/\D/g, ""),
  domain: (s) => (s.includes("@") ? s.split("@").at(-1) : ""),
  user: (s) => (s.includes("@") ? s.split("@")[0] : ""),
  first: (s) => s.trim().split(/\s+/)[0],
  last: (s) => s.trim().split(/\s+/).at(-1),
};

// A rule is a fixed list of operations on text. No dynamic expressions,
// user regular expressions or code execution.
export const separators = [
  "-",
  "_",
  "/",
  ".",
  " ",
  ":",
  "@",
  "|",
  ",",
  "#",
  ";",
  "=",
  "+",
  "\\",
  "\t",
  "·",
  "–",
  "—",
  "・",
  "~",
];
export class MissingPart extends Error {
  constructor(step) {
    super("Missing value for " + step + ".");
    this.step = step;
  }
  identify(field, record) {
    this.field = field;
    this.record = record;
    this.message =
      "Record " +
      record +
      " · " +
      field +
      " · Missing value for " +
      this.step +
      ".";
    return this;
  }
}

function partOperation(step) {
  const part = step.match(/^part:(-?[1-9]\d{0,2}):(.{1,12})$/);
  if (part) {
    const n = Number(part[1]);
    let delimiter;
    try {
      delimiter = decodeURIComponent(part[2]);
    } catch {
      return;
    }
    if (!separators.includes(delimiter)) return;
    return (text) => {
      const missing = () => {
        throw new MissingPart(step);
      };
      if (!text.includes(delimiter)) missing();
      if (n > 0) {
        let from = 0;
        for (let i = 1; i < n; i++) {
          const at = text.indexOf(delimiter, from);
          if (at < 0) missing();
          from = at + delimiter.length;
        }
        const next = text.indexOf(delimiter, from);
        const value = text.slice(from, next < 0 ? undefined : next);
        if (!value) missing();
        return value;
      }
      let end = text.length;
      for (let i = 1; i < -n; i++) {
        if (end === 0) missing();
        const at = text.lastIndexOf(delimiter, end - 1);
        if (at < 0) missing();
        end = at;
      }
      const before = end > 0 ? text.lastIndexOf(delimiter, end - 1) : -1;
      const value = text.slice(before + 1, end);
      if (!value) missing();
      return value;
    };
  }
  const number = step.match(/^(number|word):([1-9]\d{0,2})$/);
  if (number) {
    const re = number[1] === "number" ? /\p{N}+/gu : /[\p{L}\p{M}]+/gu;
    const index = Number(number[2]);
    return (text) => {
      let n = 0;
      for (const match of text.matchAll(re)) if (++n === index) return match[0];
      throw new MissingPart(step);
    };
  }
  // Use Unicode code points instead of UTF-16 offsets for fixed positions.
  const take = step.match(/^take:([1-9]\d{0,3}):([1-9]\d{0,3})$/);
  if (take) {
    const start = Number(take[1]),
      last = start + Number(take[2]) - 1;
    return (text) => {
      let n = 0,
        value = "";
      for (const ch of text) {
        if (++n >= start) value += ch;
        if (n === last) return value;
      }
      throw new MissingPart(step);
    };
  }
}

export function operation(names) {
  if (!names.length) return ops.raw;
  if (names.length > 5) throw Error("A field can have up to five operations.");
  const stages = names.map((name) => {
    const fn = Object.hasOwn(ops, name) ? ops[name] : partOperation(name);
    if (!fn) throw Error("Unknown operation: " + name);
    return fn;
  });
  if (stages.length === 1) return stages[0];
  return (value) => {
    for (const fn of stages) value = fn(value);
    return value;
  };
}

// Explicit substring choices stay opt-in. Common two-step text operations
// can be inferred by the same example matcher as the single-step forms.
export const candidates = Object.entries(ops).concat(
  [
    "first|lower",
    "last|lower",
    "first|upper",
    "last|upper",
    "user|lower",
    "domain|lower",
    "trim|upper",
    "trim|lower",
  ].map((name) => [name, operation(name.split("|"))]),
);
