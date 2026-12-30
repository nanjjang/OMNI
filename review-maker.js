import { tr } from "./locale.js";
import { byId as $, el } from "./entry-fields.js";
import { reviewScope } from "./review-scope.js";
import { reviewPage } from "./review-page-data.js";
import { reviewHTML } from "./review-page-file.js";
const set = (id, text) => ($(id).textContent = text);
const label = (id, text) => ($(id).querySelector("span").textContent = text);
const num = (n) => n.toLocaleString();
const options = () => [
  ["omit", tr("Leave out", "제외")],
  ["read", tr("Read only", "보기만")],
  ["edit", tr("Editable", "수정 가능")],
];

// A preview uses a separate, opaque origin. Save the exact snapshot that
// was inspected, never the state after the sender tried the editor.
export function reviewMaker({
  get,
  ids,
  download,
  announce,
  changed,
  valid,
  receive,
}) {
  const title = $("rmTitle"),
    note = $("rmNote"),
    preview = $("rmDialog"),
    frame = $("rmFrame");
  const roles = new Map(),
    scope = reviewScope(state);
  let started = false,
    snapshot = null,
    href = null,
    saved = null;
  function byRole(k) {
    return get().table.keys.filter((key) => roles.get(key) === k);
  }
  function state() {
    if (!started) return;
    const count = scope.selected.size;
    const n = byRole("edit").length;
    const v = ids().length + byRole("read").length;
    const ok = valid() && title.value.trim() && count && n;
    $("rvPreview").disabled = !ok;
    set(
      "rmPermission",
      tr(
        num(n) + " editable · " + num(v) + " read only",
        "수정 가능 " + num(n) + "개 · 보기만 " + num(v) + "개",
      ),
    );
    set(
      "rvFootInfo",
      !valid()
        ? tr("Choose a unique ID.", "중복 없는 기준을 선택하세요.")
        : !title.value.trim()
          ? tr("Give the page a title.", "페이지 제목을 입력하세요.")
          : !n
            ? tr(
                "Make at least one field editable.",
                "수정할 수 있는 항목을 지정하세요.",
              )
            : !count
              ? tr("Choose records for the page.", "보낼 행을 선택하세요.")
              : tr(
                  num(count) +
                    (count === 1 ? " record" : " records") +
                    " · " +
                    num(v + n) +
                    " fields in the page",
                  "선택한 " +
                    num(count) +
                    "행 · " +
                    num(v + n) +
                    "열을 페이지에 담아요.",
                ),
    );
  }
  function rolesList() {
    const required = ids();
    const host = $("rmRoles");
    host.replaceChildren();
    for (const k of get().table.keys) {
      const locked = required.includes(k);
      const row = el(locked ? "div" : "label", "rmRole"),
        select = el("select");
      if (locked) roles.delete(k);
      const name = el("bdi", null, k);
      row.append(name);
      if (locked) {
        const fixed = el(
          "span",
          "rmFixed",
          tr("ID · Read only", "기준 · 보기만"),
        );
        row.append(fixed);
        row.dataset.role = "id";
      } else {
        select.setAttribute("aria-label", k);
        for (const [value, text] of options())
          select.add(new Option(text, value));
        row.append(select);
        row.dataset.role = select.value = roles.get(k) || "omit";
        select.onchange = () => {
          roles.set(k, select.value);
          row.dataset.role = select.value;
          announce();
          state();
        };
      }
      host.append(row);
    }
  }
  function refresh() {
    if (!started) return;
    rolesList();
    scope.refresh(ids());
    state();
  }
  function start(demo) {
    if (started) {
      state();
      return;
    }
    started = true;
    const table = get().table;
    const lang = document.documentElement.lang;
    title.value = demo
      ? tr("Workshop schedule", "워크숍 일정 확인")
      : tr("Please review", "내용 확인 요청");
    note.value = demo
      ? tr(
          "Please check the rooms and start times. Send back any changes.",
          "장소와 시각을 확인하고, 변경된 내용만 돌려주세요.",
        )
      : "";
    $("rmLang").value = lang;
    set(
      "rmIntro",
      tr(
        "Send a page they can edit offline. They send a small reply back.",
        "브라우저에서 고칠 수 있는 페이지를 보내고, 바뀐 내용만 답장으로 받으세요.",
      ),
    );
    set("rmTitleLabel", tr("Page title", "페이지 제목"));
    set("rmNoteLabel", tr("Message · optional", "전할 말 · 선택 사항"));
    set("rmLangLabel", tr("Language", "페이지 언어"));
    note.placeholder = tr(
      "What should they check?",
      "어떤 내용을 확인하면 될까요?",
    );
    set("rmRolesLabel", tr("Fields to share", "보낼 항목"));
    set(
      "rmNotice",
      tr(
        "Anyone with the HTML file can read all included values. Keep a copy to check replies.",
        "HTML 파일에 담은 값은 누구나 볼 수 있어요. 나중에 답장과 비교할 수 있게 사본을 보관하세요.",
      ),
    );
    label("rvPreview", tr("Preview page", "미리보기"));
    label("rmEdit", tr("Back", "돌아가기"));
    label("rmSave", tr("Save HTML", "HTML 저장"));
    set("rmPreviewTitle", tr("Recipient preview", "받는 화면 미리보기"));
    set(
      "rmTrial",
      tr(
        "Try an edit. The file keeps the original values.",
        "여기서 고친 값은 저장되지 않아요.",
      ),
    );
    frame.title = tr("Try the review page", "검토 페이지 미리보기");
    set(
      "rmSavedInfo",
      tr(
        "Send OMNI-Review.html. You can compare a reply with this copy while the window stays open.",
        "OMNI-Review.html을 보내세요. 이 창이 열려 있는 동안 방금 저장한 페이지와 답장을 비교할 수 있어요.",
      ),
    );
    label(
      "rmUse",
      tr("Use this copy to review a reply", "이 사본으로 답장 검토"),
    );
    if (demo) {
      roles.set(table.keys[0], "edit");
      roles.set(table.keys[1], "read");
      roles.set(table.keys[2], "edit");
    }
    rolesList();
    scope.init(table, ids(), demo ? [0, 1, 2] : null);
  }
  title.oninput = () => {
    announce();
    state();
  };
  note.oninput = () => announce();
  const device = $("rmDevice");
  function narrow(on) {
    preview.classList.toggle("narrow", on);
    device.setAttribute("aria-pressed", String(on));
    label("rmDevice", tr("Phone", "휴대폰"));
  }
  device.onclick = () => narrow(!preview.classList.contains("narrow"));
  function release() {
    frame.removeAttribute("src");
    if (href) URL.revokeObjectURL(href);
    href = snapshot = null;
  }
  preview.onclose = () => {
    if (!preview.open) release();
  };
  $("rmEdit").onclick = () => preview.close();
  $("rvPreview").onclick = () => {
    if (changed() || !started || preview.open) return;
    announce();
    try {
      release();
      const page = reviewPage(get().table, {
        ids: ids(),
        title: title.value,
        note: note.value,
        lang: $("rmLang").value,
        context: byRole("read"),
        editable: byRole("edit"),
        indices: scope.indices(),
      });
      const blob = new Blob([reviewHTML(page)], {
        type: "text/html;charset=utf-8",
      });
      snapshot = { page, blob };
      href = URL.createObjectURL(blob);
      set(
        "rmAmount",
        tr(
          num(page.rows.length) +
            (page.rows.length === 1 ? " record" : " records") +
            " · " +
            num(page.keys.length) +
            " fields",
          "공유 " +
            num(page.rows.length) +
            "행 · " +
            num(page.keys.length) +
            "열",
        ),
      );
      narrow(false);
      frame.src = href + "#preview";
      preview.showModal();
    } catch (e) {
      release();
      announce(e.message);
    }
  };
  $("rmSave").onclick = () => {
    if (!snapshot || changed()) return;
    const name = "OMNI-Review.html";
    download(snapshot.blob, name);
    saved = { name, page: snapshot.page };
    preview.close();
    $("rmSaved").hidden = false;
    $("rmUse").focus();
  };
  $("rmUse").onclick = () => {
    if (saved && !changed()) receive(saved);
  };
  return {
    start,
    refresh,
    clear() {
      if (preview.open) preview.close();
      release();
      started = false;
      saved = null;
      roles.clear();
      scope.clear();
      $("rmSaved").hidden = true;
      $("rmRoles").replaceChildren();
      title.value = note.value = "";
    },
  };
}
