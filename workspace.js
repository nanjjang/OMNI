import { byId as $ } from "./entry-fields.js";
import { tr } from "./locale.js";
import { openBook } from "./xlsx.js";
import { readSource } from "./recipe.js";
import {
  formatProject,
  parseProject,
  projectSteps,
  sameCells,
} from "./project.js";
import { jobMessage, runJob } from "./job.js";
import { localFilename, projectCard, projectNotice } from "./workspace-view.js";

// Tab memory and saved projects have deliberately different lifetimes.
// A snapshot may hold the exact source workbook. Only formatProject() may
// construct the file and it serializes data and rules, never the workbook.
export function workspaces({ capture, restore, connect, download }) {
  const dialog = $("workDialog"),
    name = $("workName");
  const confirm = $("workConfirm"),
    resume = $("workResume");
  let previous = null,
    current = null,
    incoming = null,
    revision = 0,
    title = "",
    sheet = null;
  const nameFor = (state) =>
    state.left
      ? state.left.keys
          .slice(0, 2)
          .join(" · ")
          .replace(/[\r\n]/g, " ")
          .slice(0, 82)
      : tr("My workspace", "내 작업");
  function snapshot() {
    const state = capture();
    return {
      ...state,
      title: title || nameFor(state),
      sheet: state.book?.sheet || sheet,
    };
  }
  function renderName() {
    $("workLabel").textContent =
      title || tr("Local workspace", "로컬 작업 공간");
    $("workButton").title = tr(
      "Open or save a project",
      "프로젝트 열기 또는 저장",
    );
    $("workButton").setAttribute(
      "aria-label",
      $("workButton").title + " · " + $("workLabel").textContent,
    );
    projectNotice(previous);
  }
  function forget() {
    previous = null;
    projectNotice(null);
  }
  function clear() {
    forget();
    title = "";
    sheet = null;
    renderName();
  }
  function checkpoint(label = "") {
    const s = snapshot();
    if (!s.fresh && s.raw) previous = s;
    title = label.slice(0, 90).trim();
    sheet = null;
    renderName();
  }
  function restoreDraft(state) {
    restore(state);
    title = state.title;
    sheet = state.sheet;
    renderName();
  }
  $("workSwitch").onclick = () => {
    if (!previous) return;
    const selected = previous;
    const other = snapshot();
    previous = other.raw ? other : null;
    restoreDraft(selected);
    if (!previous) $("workButton").focus();
  };
  $("workForget").onclick = () => {
    forget();
    $("workButton").focus({ preventScroll: true });
  };
  function error(message = "") {
    $("workError").textContent = message;
    $("workError").hidden = !message;
  }
  function busy(lock) {
    for (const id of [
      "workChoose",
      "workConnect",
      "workResume",
      "workRemember",
    ])
      $(id).disabled = lock;
    confirm.disabled = lock || !current?.left || !name.value.trim();
    if (!current?.raw) $("workRemember").disabled = true;
    dialog.setAttribute("aria-busy", String(lock));
  }
  function show() {
    error();
    incoming = null;
    current = snapshot();
    projectCard(current, false, !!previous);
    busy(false);
    if (!dialog.open) dialog.showModal();
  }
  function reset() {
    revision++;
    incoming = current = null;
    name.value = "";
    for (const id of [
      "workContents",
      "workAttachment",
      "workMeta",
      "workFilename",
      "workError",
    ])
      $(id).replaceChildren();
    $("workFile").value = $("workExcel").value = "";
  }
  $("workButton").onclick = () => show();
  name.oninput = () => {
    $("workFilename").textContent = localFilename(name.value);
    confirm.disabled =
      !current?.left ||
      !name.value.trim() ||
      dialog.getAttribute("aria-busy") === "true";
  };
  $("workRemember").onclick = () => {
    if (!current?.raw) return;
    title = name.value.trim() || current.title;
    previous = { ...current, title };
    renderName();
    dialog.close();
  };
  $("workCancel").onclick = () => dialog.close();
  dialog.onclose = () => {
    if (!dialog.open) reset();
  };
  const valid = (id) => id === revision && dialog.open;
  async function review(state, id) {
    let message;
    const { total, steps } = projectSteps(state);
    const checked = await runJob(
      tr("Checking every record", "전체 기록 확인 중"),
      total,
      steps,
      (m) => {
        message = m;
      },
      state.lookup ? tr(" steps", "단계") : undefined,
    );
    if (!valid(id)) return null;
    if (message) throw Error(message);
    if (!checked) return null;
    return {
      ...state,
      left: checked.left,
      keys: checked.keys,
      record: checked.record,
    };
  }
  async function openFile(file) {
    if (!file) return;
    if (!dialog.open || incoming) show();
    const id = ++revision;
    busy(true);
    error();
    try {
      if (file.size > 50_000_000)
        throw Error(
          tr("Projects must fit in 50 MB.", "프로젝트는 50MB 이내여야 해요."),
        );
      const payload = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (!valid(id)) return;
      const next = await review(parseProject(payload), id);
      if (!next) return;
      incoming = { ...next, filename: file.name };
      projectCard(incoming, true, !!previous);
      $("workHeading").focus({ preventScroll: true });
    } catch (e) {
      if (valid(id)) error(jobMessage(e));
    } finally {
      if (valid(id)) busy(false);
    }
  }
  $("workChoose").onclick = () => {
    $("workFile").value = "";
    $("workFile").click();
  };
  $("workFile").onchange = () => openFile($("workFile").files[0]);
  resume.onclick = () => {
    if (!incoming) return;
    checkpoint();
    restoreDraft(incoming);
    dialog.close();
  };
  confirm.onclick = async () => {
    if (!current || incoming) return;
    const id = ++revision;
    error();
    busy(true);
    try {
      const data = formatProject({ ...current, title: name.value.trim() });
      const next = await review(parseProject(data), id);
      if (!next) return;
      title = next.title;
      renderName();
      download(
        new Blob([data], { type: "application/json;charset=utf-8" }),
        localFilename(title),
      );
      dialog.close();
    } catch (e) {
      if (valid(id)) error(jobMessage(e));
    } finally {
      if (valid(id)) busy(false);
    }
  };
  // A filename or visible sheet name is not proof of a match. Preserve
  // formatting only after checking the complete source and linked sheet.
  $("workConnect").onclick = () => {
    $("workExcel").value = "";
    $("workExcel").click();
  };
  $("workExcel").onchange = async () => {
    const file = $("workExcel").files[0];
    if (!file || !current?.sheet || incoming) return;
    const id = ++revision;
    error();
    busy(true);
    try {
      const workbook = await openBook(file);
      if (!valid(id)) return;
      const main = workbook.select(current.sheet);
      const dir = current.directory;
      if (
        !sameCells(readSource(main.csv, null), current.left) ||
        (dir?.sameBook &&
          !sameCells(
            readSource(workbook.select(dir.name).csv, null),
            dir.table,
          ))
      ) {
        throw Error(
          tr(
            "The workbook values or row order have changed. Kept the current project without attaching the file.",
            "엑셀의 값이나 행 순서가 달라요. 파일을 연결하지 않고 현재 작업을 유지했어요.",
          ),
        );
      }
      connect(main.original);
      const edited = name.value;
      show();
      name.value = edited;
      name.oninput();
      $("workAttachment").textContent = tr(
        "Connected for this tab. The workbook can contain hidden sheets. Only table values go into the project.",
        "현재 탭에서 연결했어요. 원본 파일에 숨긴 시트가 있을 수 있어요. 프로젝트에는 표의 값만 들어가요.",
      );
    } catch (e) {
      if (valid(id)) error(jobMessage(e));
    } finally {
      if (valid(id)) busy(false);
    }
  };
  $("lang").addEventListener("click", renderName);
  renderName();
  return {
    openFile,
    checkpoint,
    clear,
    detach() {
      sheet = null;
    },
    opened() {
      return dialog.open;
    },
  };
}
