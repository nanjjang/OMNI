import { tr } from "./locale.js";
import { runJob, jobMessage } from "./job.js";
import { byId as $, el } from "./entry-fields.js";
import { publishedTable, guideRows, distinct } from "./guide-model.js";
export function guideStudio({ get, download }) {
  const dialog = $("guideEditor"),
    review = $("guideReview"),
    frame = $("guideFrame"),
    host = $("guideHost");
  const colors = [
    ["forest", "Forest", "숲"],
    ["indigo", "Indigo", "남색"],
    ["sienna", "Sienna", "적갈색"],
  ];
  const lang = () => (document.documentElement.lang === "ko" ? "ko" : "en");
  let source,
    data,
    form,
    current,
    reader,
    approved,
    mode,
    revision = 0,
    values = [];
  // A layout edit must never silently add private rows that were hidden by
  // search or My picks. Pin their original positions in the editor only.
  let pinned = null,
    sourcePositions = [];
  function retain(switching = false) {
    if (!data) return;
    const view = reader?.current();
    if (
      view &&
      (view.count !== current.rows.length ||
        (switching && (form.scope || pinned)))
    ) {
      pinned = view.positions().map((i) => sourcePositions[i]);
    } else if (switching && form.scope) {
      pinned = positions();
    }
  }
  function positions() {
    const set = pinned ?? data.rows.map((_, i) => i);
    return form.scope
      ? set.filter((i) => data.rows[i][form.scope.field] === form.scope.value)
      : set;
  }
  function layoutChange() {
    retain();
    roles();
    redraw();
  }
  $("guideUnpin").onclick = () => {
    pinned = null;
    redraw();
  };
  const count = (n) => n.toLocaleString();
  const select = (id, values, chosen) => {
    const input = $(id);
    input.replaceChildren(
      ...values.map(([label, value]) => new Option(label, String(value))),
    );
    input.value = String(chosen);
    input.disabled = !values.length;
  };
  function pickPage(preview) {
    dialog.classList.toggle("reading", preview);
    $("guidePreview").setAttribute("aria-pressed", String(preview));
    $("guideEdit").setAttribute("aria-pressed", String(!preview));
    frame.scrollTop = 0;
  }
  function readStats(view) {
    $("guideStats").textContent = tr(
      count(view.count) +
        " of " +
        count(data.rows.length) +
        " records · " +
        count(current.keys.length) +
        " fields",
      count(data.rows.length) +
        "행 중 " +
        count(view.count) +
        "행 · " +
        count(current.keys.length) +
        "열",
    );
    $("guidePrepare").disabled = !view.count;
  }
  function fail(message) {
    reader = current = null;
    host.shadowRoot?.replaceChildren();
    host.hidden = true;
    $("guideStats").textContent = "";
    $("guidePrepare").disabled = true;
    $("guideMissing").textContent = $("guideConfigError").textContent = message;
  }
  function redraw() {
    if (!data) return;
    $("guideHeld").hidden = !pinned;
    if (pinned) {
      $("guideHeld").firstElementChild.textContent =
        tr("Kept from preview · ", "미리보기에서 유지한 행 · ") +
        count(pinned.length);
      $("guideUnpin").textContent = tr("Remove limit", "고정 풀기");
    }
    if (values === null) {
      fail(
        tr(
          "Use a field with up to 500 values for the row filter.",
          "행 선택 기준은 값이 500종 이하인 열을 사용하세요.",
        ),
      );
      return;
    }
    try {
      form.layout = reader?.current().layout ?? form.layout;
      sourcePositions = positions();
      const model = publishedTable(
        { keys: data.keys, rows: sourcePositions.map((i) => data.rows[i]) },
        { ...form, scope: null },
      );
      if (!model.title) model.title = tr("Untitled guide", "제목 없는 가이드");
      current = model;
      $("guideConfigError").textContent = $("guideMissing").textContent = "";
      host.hidden = false;
      reader = globalThis.OMNIReader.mount(host, current, {
        preview: true,
        theme: document.documentElement.dataset.theme || "day",
        onChange: readStats,
      });
      frame.scrollTop = 0;
    } catch (e) {
      fail(jobMessage(e));
    }
  }
  function look() {
    form.title = $("guideTitle").value;
    form.summary = $("guideSummary").value;
    for (const button of $("guideColors").children)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.tone === form.tone),
      );
    if (reader) {
      const next = {
        title: form.title.trim() || tr("Untitled guide", "제목 없는 가이드"),
        summary: form.summary.trim(),
        tone: form.tone,
      };
      reader.describe(next);
    }
  }
  function roles() {
    const list = form.selected.map((i) => [data.keys[i], i]);
    if (!form.selected.includes(form.heading))
      form.heading = form.selected[0] ?? -1;
    if (!form.selected.includes(form.lead) || form.lead === form.heading)
      form.lead = -1;
    if (
      !form.selected.includes(form.group) ||
      [form.heading, form.lead].includes(form.group)
    )
      form.group = -1;
    const none = [tr("None", "없음"), -1];
    select("guideHeading", list, form.heading);
    select(
      "guideLeading",
      [none, ...list.filter(([, i]) => i !== form.heading)],
      form.lead,
    );
    select(
      "guideGroup",
      [none, ...list.filter(([, i]) => i !== form.heading && i !== form.lead)],
      form.group,
    );
    $("guideAll").textContent = form.selected.length
      ? tr("Clear", "비우기")
      : tr("Select all", "전체 선택");
    $("guideAll").disabled = !form.selected.length && data.keys.length > 24;
    for (const control of $("guideFields").querySelectorAll("input")) {
      control.checked = form.selected.includes(+control.value);
      control.disabled = form.selected.length >= 24 && !control.checked;
    }
  }
  function fields() {
    $("guideFields").replaceChildren(
      ...data.keys.map((key, i) => {
        const label = el("label");
        const box = el("input");
        box.type = "checkbox";
        box.value = String(i);
        box.onchange = () => {
          form.selected = box.checked
            ? [...form.selected, i].sort((a, b) => a - b)
            : form.selected.filter((k) => k !== i);
          layoutChange();
        };
        label.append(box, el("bdi", null, key));
        return label;
      }),
    );
    roles();
  }
  function scope() {
    const index = Number($("guideLimit").value);
    $("guideEqual").hidden = index === -1;
    if (index === -1) {
      form.scope = null;
      values = [];
      $("guideChoice").replaceChildren();
      redraw();
      return;
    }
    values = distinct(data, index, 500);
    if (!values) {
      form.scope = null;
      select("guideChoice", [], null);
      fail(
        tr(
          "More than 500 choices. Pick another field for the row filter.",
          "값이 500종을 넘어요. 다른 열로 행을 거르세요.",
        ),
      );
      return;
    }
    const selected =
      form.scope?.field === index ? values.indexOf(form.scope.value) : -1;
    select(
      "guideChoice",
      values.map((v, i) => [
        v === ""
          ? tr("(empty)", "(빈 값)")
          : v.trim() === v && !/[\t\r\n]/.test(v)
            ? v
            : JSON.stringify(v),
        i,
      ]),
      Math.max(0, selected),
    );
    setValue();
  }
  function setValue() {
    form.scope = {
      field: +$("guideLimit").value,
      value: values[+$("guideChoice").value],
    };
    redraw();
  }
  async function use(target, preset) {
    retain(true);
    const own = ++revision;
    mode = target;
    $("guideOutput").setAttribute("aria-pressed", String(mode === "output"));
    $("guideSource").setAttribute("aria-pressed", String(mode === "source"));
    const opts = target === "output" ? source.columns : null;
    data = null;
    fail("");
    for (const control of $("guideSettings").querySelectorAll(
      "select,input,textarea,button:not(#guideSource,#guideOutput)",
    ))
      control.disabled = true;
    const next = await runJob(
      tr("Preparing guide", "가이드 준비 중"),
      source.table.rows.length,
      guideRows(source.table, opts),
      (message) => {
        if (own === revision) fail(message);
      },
    );
    if (!next || own !== revision || !dialog.open) return;
    data = next;
    for (const control of $("guideSettings").querySelectorAll(
      "select,input,textarea,button",
    ))
      control.disabled = false;
    form = preset ?? {
      language: lang(),
      title: $("guideTitle").value,
      summary: $("guideSummary").value,
      selected: [0],
      heading: 0,
      lead: -1,
      group: -1,
      scope: null,
      tone: form?.tone ?? "indigo",
      layout: "list",
    };
    $("guideTitle").value = form.title;
    $("guideSummary").value = form.summary;
    select(
      "guideLimit",
      [[tr("All records", "모든 행"), -1], ...data.keys.map((k, i) => [k, i])],
      form.scope?.field ?? -1,
    );
    fields();
    look();
    scope();
  }
  function open(preset) {
    pinned = null;
    sourcePositions = [];
    source = get();
    if (!source.table) return;
    $("guideTitle").value = tr("My guide", "나의 가이드");
    $("guideSummary").value = "";
    $("scopeTitle").textContent = tr("Include rows by", "행 선택 기준");
    $("equalTitle").textContent = tr("Exact value", "정확히 일치하는 값");
    $("guideTitleLabel").textContent = tr("Guide title", "가이드 제목");
    $("guideSummaryLabel").textContent = tr("Short introduction", "짧은 소개");
    $("headingRole").textContent = tr("Main field", "제목 열");
    $("leadingRole").textContent = tr("Leading field", "앞에 표시할 열");
    $("groupRole").textContent = tr("Filter by category", "분류 필터");
    $("guideColors").replaceChildren(
      ...colors.map(([tone, en, ko]) => {
        const b = el("button");
        b.type = "button";
        b.dataset.tone = tone;
        b.append(el("i"), el("span", null, tr(en, ko)));
        b.onclick = () => {
          form.tone = tone;
          look();
        };
        return b;
      }),
    );
    if (!dialog.open) dialog.showModal();
    pickPage(!!preset);
    $("guideEditorTitle").focus({ preventScroll: true });
    $("guideSettings").scrollTop = 0;
    use(preset ? "source" : "output", preset);
  }
  $("makeGuide").onclick = () => open();
  $("guideSource").onclick = () => {
    if (mode !== "source") use("source");
  };
  $("guideOutput").onclick = () => {
    if (mode !== "output") use("output");
  };
  $("guidePreview").onclick = () => pickPage(true);
  $("guideEdit").onclick = () => pickPage(false);
  $("guideAll").onclick = () => {
    form.selected = form.selected.length ? [] : data.keys.map((_, i) => i);
    layoutChange();
  };
  $("guideTitle").oninput = $("guideSummary").oninput = look;
  for (const [key, field] of [
    ["heading", "guideHeading"],
    ["lead", "guideLeading"],
    ["group", "guideGroup"],
  ]) {
    $(field).onchange = () => {
      form[key] = Number($(field).value);
      layoutChange();
    };
  }
  $("guideLimit").onchange = scope;
  $("guideChoice").onchange = setValue;
  $("guidePrepare").onclick = () => {
    const view = reader?.current();
    if (!view?.count || !current) return;
    $("guideConfirmTitle").textContent = current.title;
    $("guideConfirmNote").textContent = current.summary;
    $("guideReviewKeys").replaceChildren(
      ...current.keys.map((k) => el("bdi", null, k)),
    );
    $("guideReviewStats").replaceChildren(
      ...[
        [tr("Records", "포함할 행"), count(view.count)],
        [tr("Excluded", "제외할 행"), count(data.rows.length - view.count)],
        [tr("Fields", "포함할 열"), count(current.keys.length)],
      ].map(([label, value]) => {
        const box = el("div");
        box.append(el("span", null, label), el("strong", null, value));
        return box;
      }),
    );
    let message = tr(
      "Includes all matching rows across all pages. Anyone with the file can read the selected fields, title and introduction.",
      "모든 페이지에서 조건에 맞는 행을 포함해요. 파일을 받은 누구나 선택한 열과 제목, 소개를 볼 수 있어요.",
    );
    if (view.picked && !view.only)
      message += tr(
        " To save only your bookmarks, cancel and choose My picks.",
        " 북마크한 항목만 저장하려면 취소하고 ‘내 목록’을 누르세요.",
      );
    $("guideDisclosure").textContent = message;
    approved = view;
    review.showModal();
    review.scrollTop = 0;
  };
  $("guideDownload").onclick = () => {
    if (!approved) return;
    download(approved.download(), "OMNI-Guide.html");
    review.close();
  };
  review.onclose = () => {
    if (review.open) return;
    approved = null;
    $("guideReviewKeys").replaceChildren();
    $("guideConfirmTitle").textContent = $("guideConfirmNote").textContent = "";
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    revision++;
    current = reader = source = data = form = approved = null;
    values = [];
    pinned = null;
    sourcePositions = [];
    host.shadowRoot?.replaceChildren();
    for (const id of [
      "guideFields",
      "guideColors",
      "guideHeading",
      "guideLeading",
      "guideGroup",
      "guideLimit",
      "guideChoice",
    ])
      $(id).replaceChildren();
    $("guideTitle").value = $("guideSummary").value = "";
  };
  return { open };
}
