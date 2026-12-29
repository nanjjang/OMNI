// A reader has its own copy of the published values. Always enumerate
// the members explicitly. Never carry source row IDs, filters or editor
// state into a saved document, including a reader's second-generation file.
const tones = ["indigo", "forest", "sienna"];
export const normalized = (s) => s.normalize("NFC").toLowerCase();

export function publicCopy(data, indices) {
  const {
    keys,
    rows,
    title,
    summary,
    language,
    heading,
    group,
    lead,
    tone,
    layout,
  } = data;
  const fields = keys.length;
  const column = (i) => Number.isInteger(i) && i >= 0 && i < fields;
  if (
    !column(heading) ||
    !(group === -1 || column(group)) ||
    !(lead === -1 || column(lead)) ||
    !tones.includes(tone) ||
    !["list", "grid"].includes(layout) ||
    !["ko", "en"].includes(language)
  )
    throw Error("Invalid guide settings");
  return {
    title,
    summary,
    language,
    heading,
    group,
    lead,
    tone,
    layout,
    keys: keys.slice(),
    rows: indices.map((i) => keys.map((_, j) => rows[i][j])),
  };
}
export function safeJSON(value) {
  return JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}
export function visitIndex(data) {
  const { rows, group } = data;
  const groups = new Map();
  const text = rows.map((r, i) => {
    if (group >= 0) groups.set(r[group], (groups.get(r[group]) ?? 0) + 1);
    return normalized(r.join("\u0000"));
  });
  const collator = new Intl.Collator(data.language, {
    numeric: true,
    sensitivity: "base",
  });
  // Bookmarks belong to an occurrence, even if two public records look
  // identical or if the order changes after a search.
  function filter({
    query,
    category = null,
    sort = -1,
    reverse = false,
    picks = null,
  }) {
    const words = normalized(query.trim()).split(/\s+/).filter(Boolean);
    const matches = [];
    for (let i = 0; i < rows.length; i++) {
      if (picks && !picks.has(i)) continue;
      if (category !== null && rows[i][group] !== category) continue;
      if (words.every((word) => text[i].includes(word))) matches.push(i);
    }
    if (sort >= 0)
      matches.sort(
        (i, j) =>
          collator.compare(rows[i][sort], rows[j][sort]) * (reverse ? -1 : 1) ||
          i - j,
      );
    else if (reverse) matches.reverse();
    return matches;
  }
  return { groups, filter };
}
