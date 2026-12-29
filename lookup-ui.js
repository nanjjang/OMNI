import { possibleKeys, missingKeys } from "./lookup-repair.js";
import { runJob } from "./job.js";
import { read } from "./engine.js";
import { tr } from "./locale.js";
import { openText } from "./encoding-ui.js";
import { openBook } from "./xlsx.js";
import { chooseSheet } from "./sheet-picker.js";
import { lookupControls } from "./lookup-controls.js";
import { linkPreview } from "./lookup-view.js";
import { cooperate } from "./steps.js";
import {
  referenceSteps,
  scanLookupSteps,
  mergeLookupSteps,
  lookupWarning,
  referenceHeaders,
} from "./lookup.js";
const $ = (id) => document.getElementById(id);
const count = (n) => n.toLocaleString() + tr(" rows", "행");

export function lookupIssue(e) {
  if (e.reason === "Duplicate")
    return tr(
      "Reference rows " +
        e.first +
        " and " +
        e.second +
        " share the same key. Review the columns or correct the reference.",
      "참조 표의 " +
        e.first +
        "행과 " +
        e.second +
        "행의 기준값이 같아요. 기준 열이나 참조 표를 확인하세요.",
    );
  if (e.reason === "Missing")
    return tr(
      "Reference row " + e.first + " is missing a key in " + e.key + ".",
      "참조 표의 " + e.first + "행에 " + e.key + " 값이 없어요.",
    );
  if (e.reason === "Header")
    return tr(
      e.message,
      (e.side === "left" ? "원본" : "참조 표") +
        "에 " +
        e.key +
        " 열이 필요해요.",
    );
  if (e.reason === "Collision")
    return tr(
      e.message,
      "원본에 " + e.key + " 열이 있어요. 새 열의 이름을 바꾸세요.",
    );
  if (e.reason === "Unmatched")
    return e.matched
      ? tr(
          e.missing +
            " unmatched · first at source row " +
            e.first +
            ". Review the keys or allow blanks.",
          e.missing +
            "행이 일치하지 않아요. 원본 " +
            e.first +
            "행부터 확인하거나 빈칸을 허용하세요.",
        )
      : tr(e.message, "일치하는 행이 없어요. 기준 열을 확인하세요.");
  if (e.reason === "Reference")
    return tr(e.message, "이 규칙을 실행하려면 참조 표를 추가하세요.");
  if (e.message.includes("unique name"))
    return tr(e.message, "새 열마다 다른 이름을 지정하세요.");
  if (e.message.includes("different columns"))
    return tr(e.message, "기준 열 두 개를 서로 다르게 선택하세요.");
  if (e.message.includes("one and 100"))
    return tr(e.message, "가져올 열을 1개에서 100개까지 선택하세요.");
  if (e.message.includes("without braces"))
    return tr(
      e.message,
      "중괄호, 세로줄, 줄바꿈 없이 512자 안으로 열 이름을 입력하세요.",
    );
  if (e.message.startsWith("Formula detected"))
    return tr(
      e.message,
      "시트에 수식이 있어요. 값만 붙여 넣거나 다른 시트를 고르세요.",
    );
  return e.message;
}
export function linkedStudio({
  get,
  apply,
  disconnect,
  download,
  resultTarget,
}) {
  const dialog = $("joinDialog");
  const view = linkPreview();
  const controls = lookupControls(preview);
  let session,
    directory,
    ready,
    revision = 0,
    controller;
  function stop() {
    controller?.abort();
    controller = null;
    ready = null;
    $("joinMissCSV").onclick = null;
    $("joinApply").disabled = true;
  }
  function issue(e) {
    const target = $("joinProblem");
    target.hidden = false;
    target.textContent = lookupIssue(e);
  }
  async function preview() {
    stop();
    view.clear();
    const draft = controls.value();
    if (!draft) {
      $("joinStatus").textContent = tr(
        "Choose both key columns.",
        "양쪽의 기준 열을 선택하세요.",
      );
      return;
    }
    $("joinStatus").textContent = tr("Checking every row…", "모든 행 확인 중…");
    controller = new AbortController();
    const { signal } = controller;
    try {
      const prepared = await cooperate(
        referenceSteps(directory.table, draft),
        signal,
      );
      if (signal.aborted) return;
      let plan;
      if (session.left) {
        plan = await cooperate(scanLookupSteps(session.left, prepared), signal);
        if (signal.aborted) return;
        view.draw(plan, session.row);
        if (plan.missing)
          $("joinMissCSV").onclick = async () => {
            const result = await runJob(
              tr("Collecting unmatched keys", "일치하지 않는 기준값 모으는 중"),
              plan.matches.length,
              missingKeys(plan),
              (_, e) => issue(e),
            );
            if (result && !signal.aborted)
              download(result, "unmatched-keys.csv");
          };
        $("joinPolicy").hidden =
          !plan.matched ||
          (!plan.missing && !$("joinAllow").checked) ||
          session.locked;
        const problem = lookupWarning(plan);
        if (problem) return issue(problem);
      } else {
        $("joinStatus").textContent = tr(
          "Reference ready",
          "참조 표 준비 완료",
        );
        $("joinStats").textContent = tr(
          "Add the source table to see matches.",
          "원본 표를 넣으면 연결 결과가 표시돼요.",
        );
      }
      ready = { lookup: prepared.lookup, plan, directory };
      $("joinApply").disabled = false;
    } catch (error) {
      if (signal.aborted) return;
      $("joinStatus").textContent = tr("Check the link", "연결 확인");
      issue(error);
      if (error.reason === "Duplicate") {
        view.conflicts(directory.table, draft, error, [], controls.addPair);
        if (session.locked) return;
        try {
          const fixes = await cooperate(
            possibleKeys(session.left, directory.table, draft, error),
            signal,
          );
          if (!signal.aborted && fixes.length)
            view.conflicts(
              directory.table,
              draft,
              error,
              fixes,
              controls.addPair,
            );
        } catch (scanError) {
          if (!signal.aborted) issue(scanError);
        }
      }
    }
  }
  function review(next, rule, fields) {
    if (!session || !dialog.open) return;
    stop();
    directory = next;
    $("joinStart").hidden = true;
    $("joinWorkspace").hidden =
      $("joinSwap").hidden =
      $("joinApply").hidden =
        false;
    $("joinLeftName").textContent =
      session.book?.sheet || tr("Source table", "원본 표");
    $("joinRightName").textContent = directory.name;
    $("joinLeftCaption").textContent =
      tr("Source", "원본") +
      (session.left ? " · " + count(session.left.rows.length) : "");
    $("joinRightCaption").textContent =
      tr("Reference · ", "참조 표 · ") + count(directory.table.rows.length);
    $("joinInclude").hidden = session.locked || !session.append;
    $("joinAdvice").textContent = tr(
      "Only column names and settings are saved with the rule.",
      "규칙에는 열 이름과 설정만 저장돼요.",
    );
    const left = session.left || { keys: rule.on.map((k) => k.left), rows: [] };
    controls.mount(left, directory.table, rule, session.locked, fields);
    dialog.scrollTop = 0;
    preview();
  }
  function start() {
    stop();
    view.clear();
    controls.reset();
    directory = null;
    const { book, lookup } = session;
    $("joinStart").hidden = false;
    $("joinWorkspace").hidden =
      $("joinSwap").hidden =
      $("joinApply").hidden =
        true;
    $("joinGoal").textContent = lookup
      ? tr("Reference columns · ", "참조 열 · ") +
        referenceHeaders(lookup).join(", ")
      : tr(
          "Match a shared value, like a desk number. Keep every source row in its original order.",
          "창구 번호처럼 공통된 값으로 두 표를 연결해요. 원본의 모든 행과 순서를 유지해요.",
        );
    $("joinPasteHelp").textContent = tr(
      "Processed on this device",
      "이 기기에서만 처리",
    );
    $("joinPaste").placeholder = tr(
      "Desk,Pickup time\nA1,09:00\nB3,10:30",
      "창구,수령 시간\nA1,09:00\nB3,10:30",
    );
    $("joinPaste").value = "";
    $("joinRead").disabled = true;
    $("joinReadError").hidden = true;
    const names = book?.visible.filter((s) => s !== book.sheet) || [];
    $("joinBook").hidden = !names.length;
    $("joinSheets").replaceChildren(
      ...names.map((name) => {
        const btn = document.createElement("button");
        btn.textContent = name;
        btn.onclick = () =>
          load(async () => {
            const data = await openBook(new File([book.bytes], book.filename));
            const chosen = data.select(name);
            return { name, table: read(chosen.csv), sameBook: true };
          });
        return btn;
      }),
    );
    $("joinAdvice").textContent = tr(
      "Use a unique key in the reference.",
      "참조 표에서 값이 겹치지 않는 기준 열을 사용하세요.",
    );
    dialog.scrollTop = 0;
  }
  async function load(reader) {
    const ticket = ++revision;
    $("joinReadError").hidden = true;
    try {
      const next = await reader(() => dialog.open && ticket === revision);
      if (next && dialog.open && ticket === revision) {
        const rule = session.lookup;
        review(next, rule);
        $("joinSwap").focus({ preventScroll: true });
      }
    } catch (error) {
      if (!dialog.open || ticket !== revision) return;
      $("joinReadError").hidden = false;
      $("joinReadError").textContent = lookupIssue(error);
    }
  }
  async function file(chosen) {
    if (!chosen) return;
    await load(async (current) => {
      if (chosen.size > 50_000_000)
        throw Error(
          tr("Choose a file below 50 MB.", "50MB 이하의 파일을 선택해 주세요."),
        );
      if (/\.xlsx$/i.test(chosen.name)) {
        const sheet = await chooseSheet(chosen, current);
        return sheet && { name: sheet.name, table: read(sheet.csv) };
      }
      const decoded = await openText(chosen, { isCurrent: current });
      return decoded && { name: chosen.name, table: read(decoded.text) };
    });
  }
  $("joinChooseFile").onclick = () => {
    $("joinFile").value = "";
    $("joinFile").click();
  };
  $("joinFile").onchange = () => file($("joinFile").files[0]);
  $("joinPaste").oninput = () => {
    revision++;
    $("joinRead").disabled = !$("joinPaste").value.trim();
    $("joinReadError").hidden = true;
  };
  $("joinRead").onclick = () =>
    load(() => ({
      name: tr("Pasted table", "붙여넣은 표"),
      table: read($("joinPaste").value),
    }));
  $("joinStart").ondrop = (e) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    e.stopPropagation();
    file(e.dataTransfer.files[0]);
  };
  $("joinSwap").onclick = () => {
    start();
    $("joinChooseFile").focus();
  };
  $("joinCancel").onclick = $("joinClose").onclick = () => dialog.close();
  $("joinDisconnect").onclick = () => {
    if (!session.lookup || session.locked) return;
    dialog.close();
    disconnect();
  };
  $("joinApply").onclick = async () => {
    if (!ready) return;
    const draft = ready;
    const { signal } = controller;
    $("joinApply").disabled = true;
    try {
      const linked = draft.plan
        ? await cooperate(mergeLookupSteps(draft.plan), signal)
        : null;
      if (signal.aborted || draft !== ready || !dialog.open) return;
      const current = get();
      if (current.left !== session.left || current.lookup !== session.lookup)
        throw Error(
          tr(
            "Source changed. Open the link again.",
            "원본이 변경됐어요. 연결 창을 다시 여세요.",
          ),
        );
      const append = !$("joinInclude").hidden && $("joinAppend").checked;
      apply({ ...draft, linked, append });
      dialog.close();
      const target = linked ? resultTarget() : $("raw");
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
    } catch (error) {
      if (signal.aborted) return;
      issue(error);
      $("joinApply").disabled = false;
    }
  };
  function open(example) {
    session = get();
    if (!session.lookup && !session.left) return;
    revision++;
    $("joinAppend").checked = !session.lookup;
    $("joinDisconnect").hidden = !session.lookup || session.locked;
    if (example || session.directory) reviewAfterOpen(example);
    else {
      start();
      dialog.showModal();
      ($("joinSheets").firstChild || $("joinChooseFile")).focus();
    }
  }
  function reviewAfterOpen(example) {
    $("joinStart").hidden = true;
    $("joinWorkspace").hidden = false;
    dialog.showModal();
    review(
      example?.directory || session.directory,
      example?.rule || session.lookup,
      example?.fields,
    );
    $("joinClose").focus({ preventScroll: true });
  }
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    revision++;
    stop();
    view.clear();
    controls.reset();
    session = directory = null;
    $("joinFile").value = "";
    $("joinPaste").value = "";
    $("joinSheets").replaceChildren();
    for (const id of [
      "joinGoal",
      "joinRightName",
      "joinLeftName",
      "joinProblem",
      "joinReadError",
    ])
      $(id).textContent = "";
  });
  $("joinOpen").onclick = $("joinEdit").onclick = () => open();
  function refresh() {
    const { left, lookup, directory, plan, error, pattern } = get();
    $("joinOpen").hidden = !!pattern || !!lookup;
    $("joinOpen").disabled = !left;
    $("joinStrip").hidden = !lookup;
    if (!lookup) {
      $("joinBadge").textContent = $("joinHint").textContent = "";
      return;
    }
    $("joinStrip").classList.toggle("needsReference", !!error);
    $("joinBadge").textContent = directory
      ? directory.name
      : tr("Reference table needed", "참조 표 필요");
    $("joinHint").textContent = error
      ? lookupIssue(error)
      : !directory
        ? referenceHeaders(lookup).join(", ")
        : plan
          ? tr(
              plan.matched.toLocaleString() +
                " matched · " +
                plan.missing.toLocaleString() +
                " unmatched",
              plan.matched.toLocaleString() +
                "행 일치 · " +
                plan.missing.toLocaleString() +
                "행 불일치",
            )
          : count(directory.table.rows.length);
    $("joinEdit").textContent = !directory
      ? tr("Add reference", "참조 표 추가")
      : tr("Review link", "연결 확인");
  }
  return { open, refresh };
}
