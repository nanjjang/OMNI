import { byId as $, el } from "./entry-fields.js";
import { tr } from "./locale.js";
import { cooperate } from "./steps.js";
import { referenceSteps, linkedSteps } from "./lookup.js";
import { lookupIssue } from "./lookup-ui.js";
import { exportCellChanges } from "./changes.js";
import { stageTransfer } from "./intake.js";
import { reviewWorkbook, recheckWorkbook } from "./review-workbook-copy.js";
import { workbookSteps } from "./xlsx.js";
import { runJob, jobMessage } from "./job.js";
const label = (id, s) => ($(id).querySelector("span").textContent = s);
const set = (id, s) => ($(id).textContent = s);
const number = (n) => n.toLocaleString();
const size = 4;
function diff(name, from, to, id) {
  const root = el("div", "ccDelta");
  const caption = el("div", "ccField");
  caption.append(el("bdi", null, name), el("small", null, id));
  const values = el("div", "ccMove");
  function text(value) {
    return el("bdi", value ? "" : "ccEmpty", value || tr("Empty", "빈 값"));
  }
  const arrow = el("span", null, "→");
  arrow.setAttribute("aria-hidden", "true");
  values.append(text(from), arrow, text(to));
  root.append(caption, values);
  return root;
}

export function reviewedStudio({ download, use }) {
  const dialog = $("ccDialog");
  let session,
    offset = 0;
  const active = (s) => s === session && dialog.open && s.valid();
  const mode = () =>
    dialog.querySelector('input[name="ccMode"]:checked')?.value;
  const alert = (msg) => set("ccError", msg);
  function buttons() {
    if (!session) return;
    const s = session;
    const preserve = mode() === "book";
    $("ccConsentWrap").hidden = !preserve;
    $("ccConfirm").hidden = !preserve || $("ccConsent").checked;
    $("ccDownload").disabled =
      !active(s) ||
      s.saving ||
      !mode() ||
      (preserve && (!s.proposal || !$("ccConsent").checked));
    $("ccUse").disabled = !active(s) || !s.raw || s.preparing || s.saving;
    label(
      "ccDownload",
      mode() === "changes"
        ? tr("Save JSON", "JSON 저장")
        : tr("Save Excel", "엑셀 저장"),
    );
  }
  function render() {
    const s = session;
    const { copy, before, after } = s,
      list = $("ccList"),
      effects = $("ccLinked");
    const entries = copy.edits.slice(offset, offset + size);
    list.replaceChildren();
    effects.replaceChildren();
    for (const [i, c] of entries.entries()) {
      const cell = s.proposal?.positions[offset + i];
      const loc =
        cell || tr("Row " + number(c.row + 1), number(c.row + 1) + "행");
      list.append(diff(c.name, c.before, c.value, c.key + " · " + loc));
    }
    $("ccPrev").disabled = offset === 0;
    $("ccNext").disabled = offset + size >= copy.edits.length;
    $("ccPages").hidden = copy.edits.length <= size;
    set(
      "ccRange",
      number(offset + 1) +
        "–" +
        number(offset + entries.length) +
        " / " +
        number(copy.edits.length),
    );
    $("ccEffect").hidden = true;
    if (!after || !before) return;
    const displayed = new Set();
    for (const { row, key } of entries) {
      if (displayed.has(row)) continue;
      displayed.add(row);
      for (let i = copy.table.keys.length; i < after.keys.length; i++) {
        const from = before.rows[row][i],
          to = after.rows[row][i];
        if (from !== to) effects.append(diff(after.keys[i], from, to, key));
      }
    }
    $("ccEffect").hidden = !effects.childElementCount;
  }
  $("ccNext").onclick = () => {
    if (session) {
      offset += size;
      render();
    }
  };
  $("ccPrev").onclick = () => {
    if (session) {
      offset -= size;
      render();
    }
  };
  for (const radio of dialog.querySelectorAll('input[name="ccMode"]')) {
    radio.onchange = () => {
      alert("");
      buttons();
    };
  }
  $("ccConsent").onchange = buttons;
  $("ccConfirm").onclick = () => {
    $("ccConsent").focus({ preventScroll: true });
    $("ccConsentWrap").scrollIntoView({ block: "center" });
  };
  $("ccClose").onclick = $("ccBack").onclick = () => dialog.close();
  function end() {
    session?.controller.abort();
    session = null;
    $("ccList").replaceChildren();
    $("ccLinked").replaceChildren();
    for (const id of [
      "ccFile",
      "ccCount",
      "ccCaution",
      "ccError",
      "ccBookStatus",
      "ccUseHint",
    ])
      set(id, "");
    $("ccConsent").checked = false;
  }
  dialog.onclose = () => {
    if (!dialog.open) end();
  };
  $("ccDownload").onclick = async () => {
    const s = session;
    if (!s || !active(s) || $("ccDownload").disabled) return;
    alert("");
    s.saving = true;
    buttons();
    try {
      if (mode() === "book") {
        if (s.proposal && $("ccConsent").checked)
          download(s.proposal.blob, s.reopened.filename);
      } else if (mode() === "changes") {
        download(exportCellChanges(s.copy), "Reviewed.omni.changes.json");
      } else {
        const file = await runJob(
          tr("Saving the reviewed table", "검토한 표 저장 중"),
          s.copy.table.rows.length,
          workbookSteps(s.copy.table, null, true),
          alert,
        );
        if (file && active(s)) download(file, "Reviewed.xlsx");
      }
    } catch (e) {
      if (active(s)) alert(jobMessage(e));
    } finally {
      if (active(s)) {
        s.saving = false;
        buttons();
      }
    }
  };
  $("ccUse").onclick = () => {
    const s = session;
    if (!s || !active(s) || $("ccUse").disabled) return;
    const data = { raw: s.raw, edit: s.copy.edits[0], book: s.reopened };
    dialog.close();
    s.close();
    use(data);
  };
  async function prepareBook(s) {
    const {
      book,
      copy,
      controller: { signal },
    } = s;
    if (!book) return;
    try {
      const proposal = await cooperate(reviewWorkbook(book, copy), signal);
      if (!active(s)) return;
      const reopened = await recheckWorkbook(proposal.blob, book, copy);
      if (!active(s)) return;
      s.proposal = proposal;
      s.reopened = reopened;
      set(
        "ccBookStatus",
        tr(
          "Reopened the copy. Every value on " +
            book.sheet +
            " matches the preview.",
          "사본을 다시 열어 " +
            book.sheet +
            " 시트의 모든 값이 미리보기와 일치하는지 확인했어요.",
        ),
      );
      render();
    } catch (e) {
      if (!active(s)) return;
      $("ccBook").disabled = true;
      if (mode() === "book") $("ccTable").checked = true;
      $("ccBookStatus").classList.add("ccWarn");
      set("ccBookStatus", jobMessage(e));
    }
  }
  async function prepareTable(s) {
    const {
      lookup,
      reference,
      copy,
      controller: { signal },
    } = s;
    try {
      if (lookup) {
        const index = await cooperate(
          referenceSteps(reference, lookup),
          signal,
        );
        const after = await cooperate(linkedSteps(copy.table, index), signal);
        if (!active(s)) return;
        s.after = after;
        render();
      }
      const { raw } = stageTransfer({ table: copy.table });
      if (raw.includes("\r"))
        throw Error(
          tr(
            "Use Excel to preserve carriage returns.",
            "줄 바꿈을 보존하려면 엑셀로 저장하세요.",
          ),
        );
      s.raw = raw;
    } catch (e) {
      if (!active(s)) return;
      $("ccUseHint").classList.add("ccWarn");
      set(
        "ccUseHint",
        tr(
          "Studio cannot reopen this selection. ",
          "현재 선택을 작업 공간에서 열 수 없어요. ",
        ) + (e.reason ? lookupIssue(e) : jobMessage(e)),
      );
    }
  }

  function open(plan) {
    if (dialog.open || !plan.valid()) return;
    end();
    const s = (session = {
      ...plan,
      controller: new AbortController(),
      preparing: true,
    });
    const { copy, book } = s,
      edits = copy.edits.length,
      rows = new Set(copy.edits.map((c) => c.row)).size;
    offset = 0;
    set("ccKicker", tr("Review copy", "사본 미리보기"));
    set(
      "ccHeading",
      tr(
        number(edits) +
          (edits === 1 ? " edit" : " edits") +
          " in " +
          number(rows) +
          (rows === 1 ? " row" : " rows"),
        "수정 " + number(edits) + "건 · " + number(rows) + "개 행",
      ),
    );
    $("ccClose").setAttribute("aria-label", tr("Close", "닫기"));
    set("ccReviewLabel", tr("Selected changes", "선택한 수정"));
    set(
      "ccCount",
      tr(
        "Source · " +
          number(copy.table.rows.length) +
          (copy.table.rows.length === 1 ? " row" : " rows"),
        "원본 " + number(copy.table.rows.length) + "행",
      ),
    );
    set("ccBefore", tr("Current", "현재 값"));
    set("ccAfter", tr("In your copy", "사본에 들어갈 값"));
    set("ccChoose", tr("Save as", "저장 형식"));
    set("ccBookTitle", tr("Keep workbook formatting", "원본 서식 유지"));
    set("ccFile", book ? book.filename + " · " + book.sheet : "");
    const hidden = book?.hidden
      ? tr(
          ", " + number(book.hidden) + " hidden",
          ", 숨김 " + number(book.hidden) + "개",
        )
      : "";
    set(
      "ccCaution",
      book
        ? tr(
            "Include all sheets (" +
              number(book.sheets.length) +
              hidden +
              ") and file metadata. Old cell text may remain in the file.",
            "모든 시트(" +
              number(book.sheets.length) +
              "개" +
              hidden +
              ")와 파일 정보를 포함해요. 파일 안에 이전 셀 값이 남을 수 있어요.",
          )
        : "",
    );
    set("ccTableTitle", tr("New workbook", "새 엑셀 파일"));
    set(
      "ccTableDetail",
      tr(
        "All source columns and rows as text. No linked fields or other sheets.",
        "원본 표 전체를 텍스트로 담아요. 연결된 열과 다른 시트는 빠져요.",
      ),
    );
    set("ccChangesTitle", tr("Changes only", "변경 파일"));
    set(
      "ccChangesDetail",
      tr(
        "JSON with all column names, IDs and approved before and after values.",
        "모든 열 이름, 대상 행의 기준 값, 승인한 수정 전후 값이 담긴 JSON이에요.",
      ),
    );
    set(
      "ccEffectTitle",
      tr("Linked fields in Studio", "작업 공간의 연결된 열"),
    );
    set(
      "ccEffectHelp",
      tr(
        "These update when you open the copy in Studio. The reference sheet stays intact.",
        "작업 공간에서 열면 아래 값도 바뀌어요. 참조 시트는 그대로예요.",
      ),
    );
    label("ccBack", tr("Back", "돌아가기"));
    label("ccConfirm", tr("Check sheets", "시트 확인"));
    label("ccUse", tr("Open in Studio", "작업 공간에서 열기"));
    for (const k of ["ccPrev", "ccNext"])
      $(k).setAttribute(
        "aria-label",
        k === "ccPrev"
          ? tr("Previous changes", "이전 수정")
          : tr("Next changes", "다음 수정"),
      );
    set(
      "ccUseHint",
      tr(
        "Opening keeps your rules, resets pinned examples and lets you switch back.",
        "열면 규칙은 유지되고 고정 예시는 초기화돼요. 이전 작업으로 돌아갈 수 있어요.",
      ),
    );
    $("ccUseHint").classList.remove("ccWarn");
    $("ccBookLabel").hidden = !book;
    $("ccBook").disabled = !book;
    $("ccBook").checked = !!book;
    $("ccTable").checked = !book;
    $("ccBookStatus").classList.remove("ccWarn");
    set(
      "ccBookStatus",
      book
        ? tr(
            "Checking the original workbook…",
            "원본 통합 문서를 확인하고 있어요…",
          )
        : "",
    );
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector(".ccContent").scrollTop = 0;
    $("ccHeading").focus({ preventScroll: true });
    buttons();
    Promise.all([prepareTable(s), prepareBook(s)]).then(() => {
      if (!active(s)) return;
      s.preparing = false;
      buttons();
    });
  }
  return { open };
}
