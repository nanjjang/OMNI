// OOXML display choices are independent of cell storage. All data, including
// strings that look like formulas, is emitted as inline text by workbook().
export const styleSheet = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF172039"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF4648CF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0F3FB"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="left" vertical="center" wrapText="1" indent="1"/></xf>
    <xf numFmtId="49" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="left" vertical="center" wrapText="1" indent="1"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
function measure(value) {
  let width = 0,
    largest = 0;
  for (const c of value) {
    if (c === "\n") {
      largest = Math.max(width, largest);
      width = 0;
    } else width += c.codePointAt(0) > 0x2e7f ? 2 : 1;
    if (width > 64) break;
  }
  return Math.max(largest, width);
}
export function columnWidths(keys, rows) {
  const widths = keys.map((name) => Math.max(14, measure(name) + 7));
  for (const row of rows.slice(0, 300))
    row.forEach(
      (cell, i) => (widths[i] = Math.max(widths[i], measure(cell) + 5)),
    );
  return (
    "<cols>" +
    widths
      .map(
        (w, i) =>
          '<col min="' +
          (i + 1) +
          '" max="' +
          (i + 1) +
          '" width="' +
          Math.min(65, w) +
          '" customWidth="1"/>',
      )
      .join("") +
    "</cols>"
  );
}
