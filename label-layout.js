// Dimensions are physical millimetres. Both sheet sizes leave space for
// ordinary printer margins. Gap and sheet geometry are independent of zoom.
export const layouts = {
  badge: { width: 90, height: 60, cols: 2, rows: 4, gap: 4 },
  parcel: { width: 90, height: 46, cols: 2, rows: 5, gap: 4 },
  compact: { width: 60, height: 34, cols: 3, rows: 7, gap: 3 },
};
export const papers = { A4: [210, 297], Letter: [215.9, 279.4] };
export const colors = {
  indigo: "#4642ca",
  jade: "#007165",
  coral: "#bb354e",
  ink: "#162039",
};
export const slots = ["headline", "detail", "code", "qr"];

// Carry column names, never row numbers or values, to another workspace.
// Only allow known controls even when a URL is assembled outside Studio.
export function checkedLayout(layout, keys) {
  if (
    !layout ||
    !Object.hasOwn(layouts, layout.style) ||
    !Object.hasOwn(papers, layout.paper) ||
    !Object.hasOwn(colors, layout.color) ||
    !["style", "paper", "color", "heading"].every(
      (k) => typeof layout[k] === "string",
    ) ||
    layout.heading.length > 42 ||
    /[\r\n\u0000]/.test(layout.heading)
  )
    throw Error("Invalid label layout.");
  const { style, paper, color, heading } = layout;
  const result = { style, paper, color, heading };
  for (const slot of slots) {
    const value = layout[slot];
    if ((slot !== "headline" && value == null) || keys.includes(value))
      result[slot] = value ?? null;
    else throw Error("Unknown label field.");
  }
  return result;
}
export function defaultLayout(keys) {
  return {
    style: "badge",
    paper: "A4",
    color: "indigo",
    heading: "",
    headline: keys[0],
    detail: keys[1] ?? null,
    code: keys[2] ?? null,
    qr: null,
  };
}
export function dimensions(layout) {
  const { width, height, rows, cols, gap } = layouts[layout.style];
  const [paperWidth, paperHeight] = papers[layout.paper];
  const left = (paperWidth - width * cols - gap * (cols - 1)) / 2;
  const top = (paperHeight - height * rows - gap * (rows - 1)) / 2;
  return {
    width,
    height,
    rows,
    cols,
    gap,
    left,
    top,
    paperWidth,
    paperHeight,
    capacity: rows * cols,
  };
}
