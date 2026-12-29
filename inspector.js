import { tr } from "./locale.js";
import { inspectSteps } from "./audit.js";
import { runJob } from "./job.js";

const $ = (id) => document.getElementById(id);
const pageSize = 5;

function* reportSteps({ issues, ...summary }) {
  const parts = [
    JSON.stringify(summary, null, 2).slice(0, -2) + ',\n  "issues": [',
  ];
  let length = parts[0].length;
  for (let start = 0; start < issues.length; start += 1024) {
    const section =
      (start ? "," : "") +
      issues
        .slice(start, start + 1024)
        .map((issue) => "\n    " + JSON.stringify(issue))
        .join(",");
    length += section.length;
    if (length > 100_000_000)
      throw Error(
        tr(
          "Report is too large. Split the table.",
          "보고서가 너무 큽니다. 표를 나눠서 저장하세요.",
        ),
      );
    parts.push(section);
    yield Math.min(start + 1024, issues.length);
  }
  parts.push("\n  ]\n}");
  return new Blob(parts, { type: "application/json" });
}

export function inspector({ get, select, edit, download, onError }) {
  const dialog = $("audit");
  const filters = Array.from($("checks").querySelectorAll("button"));
  const list = $("auditIssues");
  $("inspect").onclick = () => scan();
  $("auditClose").onclick = () => dialog.close();
  dialog.onclose = () => {
    if (dialog.open) return;
    $("auditPage").onchange = $("auditPage").onkeydown = null;
    for (const element of [
      ...filters,
      $("auditPrev"),
      $("auditNext"),
      $("auditDownload"),
    ])
      element.onclick = null;
    list.replaceChildren();
    $("auditRules").textContent = $("auditNote").textContent = "";
  };
  async function scan(type = "all", page = 0) {
    const { table, columns } = get();
    const report = await runJob(
      tr("Inspecting output", "결과 검사 중"),
      table.rows.length,
      inspectSteps(table, columns),
      onError,
    );
    if (!report) return;
    const { records, omitted, fields, issues } = report;
    const counts = {
      all: issues.length,
      duplicate: report.duplicates,
      empty: fields.reduce((n, f) => n + f.empty, 0),
      formula: fields.reduce((n, f) => n + f.formula, 0),
    };
    const titles = {
      all: tr("All flags", "전체"),
      duplicate: tr("Duplicates", "중복"),
      empty: tr("Empty cells", "빈 값"),
      formula: tr("Formula-like", "수식 주의"),
    };
    const labels = {
      duplicate: tr("Duplicate", "중복"),
      empty: tr("Empty", "빈 값"),
      formula: tr("Formula-like", "수식 주의"),
    };
    $("auditNote").textContent =
      records +
      tr(" records", "행") +
      (omitted.length
        ? tr(" · Unused fields: ", " · 사용하지 않은 열 ") + omitted.join(", ")
        : tr(" · All source fields used", " · 모든 원본 열 사용"));
    $("auditDetails").open = false;
    $("auditRules").textContent = fields
      .map(
        (f) =>
          f.output +
          " ← " +
          f.rule +
          "\n" +
          titles.empty +
          " " +
          f.empty +
          "  ·  " +
          titles.formula +
          " " +
          f.formula,
      )
      .join("\n\n");
    $("auditClose").ariaLabel = tr("Close", "닫기");
    $("auditPrev").ariaLabel = tr("Previous flags", "이전 항목");
    $("auditNext").ariaLabel = tr("Next flags", "다음 항목");
    $("auditDownload").onclick = async () => {
      const file = await runJob(
        tr("Preparing report", "보고서 만드는 중"),
        issues.length,
        reportSteps(report),
        (message) => alert(message),
      );
      if (file) download(file, "omni-review.json");
    };
    let filtered;
    for (const filter of filters) {
      const key = filter.dataset.check;
      filter.querySelector("strong").textContent = counts[key].toLocaleString();
      filter.querySelector("span").textContent = titles[key];
      filter.disabled = !counts[key];
      filter.onclick = () => show(key, 0);
    }
    function show(key, at) {
      type = key;
      filtered =
        type === "all" ? issues : issues.filter((item) => item.type === type);
      for (const button of filters)
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.check === type),
        );
      $("auditClear").hidden = !!issues.length;
      $("auditPager").hidden = list.hidden = !issues.length;
      $("auditListTitle").textContent = titles[type];
      const pages = Math.ceil(filtered.length / pageSize);
      $("auditListTitle").hidden = pages > 1;
      $("auditPageLabel").hidden = pages <= 1;
      $("auditPage").max = pages;
      $("auditPages").textContent = " / " + pages.toLocaleString();
      display(at);
    }
    function display(at) {
      page = Math.max(
        0,
        Math.min(at, Math.ceil(filtered.length / pageSize) - 1),
      );
      $("auditPage").value = page + 1;
      const first = page * pageSize;
      const last = Math.min(first + pageSize, filtered.length);
      $("auditRange").textContent = filtered.length
        ? [first + 1, last].map((n) => n.toLocaleString()).join("–") +
          " / " +
          filtered.length.toLocaleString()
        : "";
      $("auditPrev").disabled = !page;
      $("auditNext").disabled = last >= filtered.length;
      list.replaceChildren();
      for (const issue of filtered.slice(first, last)) {
        const item = $("auditEntry").content.firstElementChild.cloneNode(true);
        const number = "#" + issue.record;
        item.dataset.issue = issue.type;
        item.querySelector(".issueNumber").textContent = number;
        item.querySelector(".issueType").textContent = labels[issue.type];
        const description =
          issue.type === "duplicate"
            ? tr("Matches row ", "같은 결과 · 원본 ") +
              issue.matches +
              tr("", "행")
            : issue.field;
        item.querySelector(".issueDescription").textContent = description;
        const jump = item.querySelector(".auditJump");
        jump.title =
          tr("Show source row ", "원본 행 보기 ") +
          number +
          " · " +
          description;
        jump.onclick = () => {
          dialog.close();
          select(issue, true);
        };
        const pencil = item.querySelector(".auditEdit");
        pencil.querySelector("span").textContent = tr("Edit", "편집");
        pencil.setAttribute(
          "aria-label",
          tr("Edit source row ", "원본 행 편집 ") + issue.record,
        );
        pencil.onclick = () => {
          select(issue, false);
          edit(() => {
            dialog.close();
            scan(type, page);
          });
        };
        list.append(item);
      }
    }
    const jumpToPage = () => {
      const next = $("auditPage").valueAsNumber;
      display(Number.isInteger(next) ? next - 1 : page);
    };
    $("auditPage").onchange = jumpToPage;
    $("auditPage").onkeydown = (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        jumpToPage();
      }
    };
    $("auditPrev").onclick = () => display(page - 1);
    $("auditNext").onclick = () => display(page + 1);
    show(counts[type] ? type : "all", page);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}
