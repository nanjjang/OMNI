import { reconcile } from "./compare.js";
import { output, read } from "./engine.js";
import { workbook } from "./xlsx.js";
import { chooseSheet } from "./sheet-picker.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
export function comparison(getSource, download) {
  let source,
    other,
    report,
    revision = 0;
  const options = (id, keys) =>
    $(id).replaceChildren(...keys.map((x) => new Option(x, x)));
  function show() {
    report = null;
    $("changes").replaceChildren();
    try {
      if (!other) return;
      report = reconcile(
        source,
        other,
        $("leftKey").value,
        $("rightKey").value,
      );
      const { matched, leftOnly, rightOnly, changed, diff } = report;
      $("metrics").textContent = tr(
        matched +
          " matched · " +
          changed +
          " changed · " +
          leftOnly +
          " left only · " +
          rightOnly +
          " right only",
        "일치 " +
          matched +
          " · 변경 " +
          changed +
          " · 원본에만 " +
          leftOnly +
          " · 두 번째 표에만 " +
          rightOnly,
      );
      const table = document.createElement("table");
      const header = table.createTHead().insertRow();
      for (const key of diff.keys) {
        const th = document.createElement("th");
        th.textContent = key;
        header.append(th);
      }
      const body = table.createTBody();
      for (const values of diff.rows.slice(0, 100)) {
        const row = body.insertRow();
        for (const value of values) row.insertCell().textContent = value;
      }
      if (diff.rows.length) $("changes").append(table);
      else
        $("changes").textContent = tr(
          "No differences in shared fields.",
          "공통 필드에 차이가 없습니다.",
        );
    } catch (e) {
      $("metrics").textContent = e.message;
    } finally {
      $("mergeBook").disabled = !report;
      $("diffBook").disabled = !report?.diff.rows.length;
    }
  }
  $("compare").onclick = () => {
    source = getSource();
    if (!source) return;
    revision++;
    other = null;
    show();
    $("rightFile").value = "";
    options("leftKey", source.keys);
    options("rightKey", []);
    $("metrics").textContent = tr(
      "Choose the second table.",
      "비교할 두 번째 표를 선택하세요.",
    );
    $("compareDialog").showModal();
  };
  $("rightFile").onchange = async () => {
    const file = $("rightFile").files[0],
      run = ++revision;
    other = null;
    show();
    options("rightKey", []);
    if (!file) return;
    try {
      if (file.size > 16000000) throw Error("Select a table below 16 MB.");
      const isBook = /\.xlsx$/i.test(file.name);
      const book = isBook
        ? await chooseSheet(file, () => revision === run)
        : null;
      if (revision !== run) return;
      if (isBook && !book) {
        $("metrics").textContent = tr(
          "Choose a second file.",
          "두 번째 파일을 선택하세요.",
        );
        $("rightFile").value = "";
        return;
      }
      const text = book ? book.csv : await file.text();
      if (revision !== run) return;
      other = read(text);
      options("rightKey", other.keys);
      const key =
        source.keys.find(
          (k) =>
            other.keys.includes(k) && /^(id|sku|code|번호|주문번호)$/i.test(k),
        ) || source.keys.find((k) => other.keys.includes(k));
      if (key) $("leftKey").value = $("rightKey").value = key;
      show();
    } catch (e) {
      if (run === revision) $("metrics").textContent = e.message;
    }
  };
  $("leftKey").onchange = $("rightKey").onchange = show;
  $("diffBook").onclick = () =>
    download(output(report.diff, "csv"), "omni-differences.csv");
  $("mergeBook").onclick = () => {
    try {
      download(workbook(report.merged), "omni-joined.xlsx");
    } catch (e) {
      $("metrics").textContent = e.message;
    }
  };
  $("compareDialog").onclose = () => {
    revision++;
    source = other = report = null;
    $("changes").replaceChildren();
    $("rightFile").value = "";
  };
}
