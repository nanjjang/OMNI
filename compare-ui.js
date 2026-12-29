import { openText, encodingName } from "./encoding-ui.js";
import { reconcileSteps, reviewed } from "./compare.js";
import { reviewList } from "./compare-list.js";
import { read } from "./engine.js";
import { textSteps } from "./steps.js";
import { workbookSteps } from "./xlsx.js";
import { runJob } from "./job.js";
import { chooseSheet } from "./sheet-picker.js";
import { tr } from "./locale.js";

const $ = (id) => document.getElementById(id);
const rows = (n) => n.toLocaleString() + tr(" rows", "행");
function failure(message, error) {
  const region =
    error?.side === "left"
      ? tr("Source", "원본")
      : tr("Second table", "두 번째 표");
  let advice = message;
  if (error?.reason === "Duplicate")
    advice = tr(
      region +
        " · " +
        error.key +
        " repeats at rows " +
        error.first +
        " and " +
        error.second +
        ". Add another key or choose different columns.",
      region +
        " · " +
        error.key +
        " 값이 " +
        error.first +
        "행과 " +
        error.second +
        "행에서 같아요. 보조 기준 열을 추가하거나 다른 열을 선택하세요.",
    );
  if (error?.reason === "Missing")
    advice = tr(
      region + " · " + error.key + " is blank at row " + error.first + ".",
      region +
        " · " +
        error.first +
        "행의 " +
        error.key +
        " 값이 비어 있습니다.",
    );
  if (message === "Choose distinct key columns.")
    advice = tr(message, "기준 열과 보조 기준 열은 달라야 합니다.");
  $("metrics").classList.add("failed");
  $("metrics").textContent = advice;
}
function* compose(report, selection) {
  const table = selection ? reviewed(report, selection) : report.merged;

  return yield* workbookSteps(table, null, true);
}
export function comparison(getSource, download) {
  let source,
    other,
    report,
    revision = 0,
    extra = false,
    previous;
  const list = reviewList();
  const keys = ["leftKey", "rightKey", "leftKey2", "rightKey2"];
  const dialog = $("compareDialog");
  const fields = () => keys.map((id) => $(id).value);
  const setOptions = (id, names) =>
    $(id).replaceChildren(...names.map((s) => new Option(s, s)));
  function clear() {
    list.reset();
    report = null;
    $("metrics").classList.remove("failed");
    $("metrics").textContent = "";
  }
  function keyMode() {
    $("pairExtra").hidden = !extra;
    $("pairLabel").textContent = extra
      ? tr("One key", "기준 하나만")
      : tr("Add key", "기준 추가");
    $("togglePair").classList.toggle("paired", extra);
  }
  async function show() {
    clear();
    keyMode();
    if (!source || !other) return;
    previous = fields();
    const [a, b, x, y] = previous;
    const run = ++revision;
    const next = await runJob(
      tr("Matching rows", "기준 값 비교 중"),
      2 * (source.rows.length + other.rows.length),
      reconcileSteps(source, other, extra ? [a, x] : a, extra ? [b, y] : b),
      failure,
    );
    if (run !== revision || !dialog.open) return;
    if (!next) {
      if (!$("metrics").textContent)
        $("metrics").textContent = tr(
          "Cancelled. Choose a key to compare again.",
          "취소했습니다. 기준 열을 선택하면 다시 비교합니다.",
        );
      return;
    }
    report = next;
    const { matched, changed, leftOnly, rightOnly, diff } = next;
    $("metrics").textContent = tr(
      matched +
        " matched · " +
        changed +
        " changed · " +
        leftOnly +
        " source only · " +
        rightOnly +
        " incoming",
      "일치 " +
        matched +
        "행 · 변경 " +
        changed +
        "행 · 원본에만 " +
        leftOnly +
        "행 · 두 번째 표에만 " +
        rightOnly +
        "행",
    );
    $("diffBook").disabled = !diff.rows.length;
    list.show(report);
  }
  function setFile(table, name, format) {
    other = table;
    $("rightName").textContent = name;
    $("rightCount").textContent =
      rows(table.rows.length) + (format ? " · " + format : "");
    $("pairControls").hidden = false;
    extra = false;
    for (const id of keys)
      setOptions(id, id.startsWith("left") ? source.keys : table.keys);
    const rightNames = new Set(table.keys);
    const common = source.keys.filter((k) => rightNames.has(k));
    const key =
      common.find((k) => /^(id|sku|code|번호|주문번호)$/i.test(k)) || common[0];
    if (key) $("leftKey").value = $("rightKey").value = key;
    $("togglePair").hidden = source.keys.length < 2 || other.keys.length < 2;
    secondPair();
    return show();
  }
  function secondPair() {
    const left = $("leftKey").value,
      right = $("rightKey").value;
    const available = new Set(other.keys.filter((k) => k !== right));
    const shared = source.keys.find((k) => k !== left && available.has(k));
    $("leftKey2").value = shared ?? source.keys.find((k) => k !== left) ?? "";
    $("rightKey2").value = shared ?? available.values().next().value ?? "";
  }
  function open() {
    source = getSource();
    if (!source) return;
    revision++;
    other = null;
    extra = false;
    clear();
    $("rightFile").value = "";
    $("pairControls").hidden = true;
    $("rightName").textContent = tr("Second table", "두 번째 표");
    $("rightCount").textContent = tr("Drop a file here", "파일을 끌어놓으세요");
    $("compareCount").textContent =
      rows(source.rows.length) +
      " · " +
      source.keys.length +
      tr(" columns", "열");
    $("metrics").textContent = tr(
      "Choose a second file, then match rows by one or two exact keys.",
      "두 번째 파일을 열고 한두 개의 열을 기준으로 같은 행을 찾으세요.",
    );
    dialog.showModal();
  }
  $("compare").onclick = open;
  $("chooseCompare").onclick = () => {
    $("rightFile").value = "";
    $("rightFile").click();
  };
  async function load(file) {
    if (!file || !list.confirmDiscard()) return;
    const run = ++revision;
    try {
      if (file.size > 16000000)
        throw Error(
          tr("Select a table below 16 MB.", "16MB 이하 표를 선택하세요."),
        );
      const isBook = /\.xlsx$/i.test(file.name);
      const book = isBook
        ? await chooseSheet(file, () => revision === run)
        : null;
      if (revision !== run || (isBook && !book)) return;
      const decoded = book
        ? null
        : await openText(file, { isCurrent: () => revision === run });
      if (revision !== run || (!book && !decoded)) return;
      const table = read(book ? book.csv : decoded.text);
      await setFile(
        table,
        file.name,
        book ? book.name : encodingName(decoded.encoding),
      );
    } catch (e) {
      if (revision !== run) return;
      failure(
        file.name +
          " · " +
          e.message +
          (other
            ? tr(" Previous table retained.", " 기존 비교 표를 유지했어요.")
            : ""),
        e,
      );
    }
  }
  $("rightFile").onchange = () => load($("rightFile").files[0]);
  dialog.ondrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    $("drop").hidden = true;
    if (event.dataTransfer.files.length !== 1)
      return failure(
        tr("Drop one table at a time.", "표를 한 개씩 끌어놓으세요."),
      );
    load(event.dataTransfer.files[0]);
  };
  for (const id of keys)
    $(id).onchange = () => {
      if (!list.confirmDiscard()) {
        keys.forEach((key, i) => ($(key).value = previous[i]));
        return;
      }
      show();
    };
  $("togglePair").onclick = () => {
    if (!list.confirmDiscard()) return;
    extra = !extra;
    if (extra) secondPair();
    show();
  };
  $("diffBook").onclick = async () => {
    if (!report?.diff.rows.length) return;
    const content = await runJob(
      tr("Exporting changes", "전체 차이 저장 중"),
      report.diff.rows.length,
      textSteps(report.diff, null, "csv", true),
      failure,
    );
    if (content) download(content, "omni-differences.csv");
  };
  async function excel(selection) {
    if (!report) return;
    const count = source.rows.length + (selection ? report.rightOnly : 0);
    const data = await runJob(
      tr("Building workbook", "엑셀 파일 만드는 중"),
      count,
      compose(report, selection),
      failure,
    );
    if (!data) return;
    download(data, selection ? "omni-reviewed.xlsx" : "omni-joined.xlsx");
    if (selection) list.saved();
  }
  $("mergeBook").onclick = () => excel(null);
  $("reviewBook").onclick = () => excel(list.selected);
  $("compareClose").onclick = () => {
    if (list.confirmDiscard()) dialog.close();
  };
  dialog.oncancel = (event) => {
    if (!list.confirmDiscard()) event.preventDefault();
  };
  dialog.onclose = () => {
    revision++;
    clear();
    source = other = previous = null;
    $("rightFile").value = "";
    $("rightName").textContent = $("rightCount").textContent = "";
    for (const key of keys) $(key).replaceChildren();
  };
  return (table, name) => {
    open();
    return setFile(table, name, "");
  };
}
