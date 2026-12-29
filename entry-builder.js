import {
  byId as $,
  el,
  action,
  drawFields,
  valueList,
} from "./entry-fields.js";
import { blankForm, checkedForm, formKeys } from "./entry-model.js";
import { tr } from "./locale.js";
import { project } from "./engine.js";
import { jobMessage } from "./job.js";

const choicesLabel = () => ({
  text: tr("Short text", "한 줄 입력"),
  note: tr("Long text", "여러 줄 입력"),
  choice: tr("Choice", "선택 목록"),
  serial: tr("Auto number", "자동 번호"),
});

export function formMaker({ initial, get, onChange }) {
  const modal = $("formMaker");
  let saved = initial,
    enabled = !!initial,
    keys = [],
    plan,
    active,
    draft,
    ready;
  function value() {
    return enabled && keys.length ? saved : undefined;
  }
  function refresh() {
    const open = !!value();
    $("launchStyle").hidden = !keys.length;
    $("openForm").setAttribute("aria-pressed", String(open));
    $("openTable").setAttribute("aria-pressed", String(!open));
    $("formSummary").hidden = !open;
    $("formCount").textContent =
      keys.length +
      (keys.length === 1 ? tr(" field", "개 항목") : tr(" fields", "개 항목"));
    $("nodeTool").hidden = $("nodeExplanation").hidden = open;
    $("share").dispatchEvent(new Event("toolchange"));
    onChange();
  }
  function reset() {
    keys = formKeys(get());
    if (keys.length) {
      try {
        saved = checkedForm(saved, keys);
      } catch {
        try {
          saved = checkedForm(initial, keys);
          enabled = true;
        } catch {
          saved = blankForm(keys);
          enabled = false;
        }
      }
    }
    refresh();
  }
  $("openForm").onclick = () => {
    enabled = true;
    refresh();
  };
  $("openTable").onclick = () => {
    enabled = false;
    refresh();
  };
  function buildMenu() {
    const list = $("fieldPlan");
    list.replaceChildren();
    plan.fields.forEach((field, i) => {
      const b = action("fieldOption", null, () => {
        active = i;
        paint();
        $("fieldKind").focus();
      });
      b.setAttribute("aria-pressed", String(active === i));
      b.append(el("small", null, String(i + 1)), el("bdi", null, field.key));
      list.append(b);
    });
  }
  function tryOutput() {
    const out = $("trialResult");
    if (!ready) {
      out.replaceChildren();
      return;
    }
    try {
      const row = keys.map((k) => draft.get(k) ?? "");
      const projected = project({ keys, rows: [row] }, get().columns);
      out.replaceChildren(valueList(projected.keys, projected.rows[0]));
    } catch (e) {
      out.replaceChildren(el("p", "fieldMessage", jobMessage(e)));
    }
  }
  function update() {
    ready = null;
    try {
      ready = checkedForm(plan, keys);
      $("makerError").textContent = "";
    } catch (e) {
      $("makerError").textContent = e.message;
    }
    $("keepFields").disabled = !ready;
    $("fieldTrial").replaceChildren();
    if (ready) {
      for (const f of ready.fields)
        if (f.type === "serial") draft.set(f.key, f.first);
      drawFields($("fieldTrial"), ready, draft, tryOutput);
    }
    tryOutput();
  }
  function paint() {
    buildMenu();
    const host = $("fieldSettings"),
      field = plan.fields[active];
    const toolbar = el("div", "bar orderButtons");
    function move(delta) {
      const other = active + delta;
      [plan.fields[active], plan.fields[other]] = [
        plan.fields[other],
        plan.fields[active],
      ];
      active = other;
      paint();
      $("fieldPlan").children[active].focus();
    }
    const left = action("", tr("Move up", "앞으로"), () => move(-1)),
      right = action("", tr("Move down", "뒤로"), () => move(1));
    left.id = "moveFieldUp";
    right.id = "moveFieldDown";
    left.disabled = !active;
    right.disabled = active === plan.fields.length - 1;
    const heading = el("b", null, field.key);
    heading.dir = "auto";
    toolbar.append(heading, left, right);
    const select = el("select"),
      kind = el("label", null, tr("Field type", "입력 방식"));
    select.id = "fieldKind";
    for (const [key, label] of Object.entries(choicesLabel()))
      select.add(new Option(label, key));
    select.value = field.type;
    select.onchange = () => {
      const type = select.value;
      draft.delete(field.key);
      let next = { key: field.key, type };
      if (type === "serial") next.first = "001";
      else {
        next.required = field.required ?? true;
        if (type === "choice") next.choices = [];
      }
      plan.fields[active] = next;
      paint();
      $("fieldKind").focus();
    };
    kind.append(select);
    host.replaceChildren(toolbar, kind);
    if (field.type === "serial") {
      const wrap = el("label", null, tr("First code", "시작 번호")),
        first = el("input");
      first.id = "firstNumber";
      first.autocomplete = "off";
      first.value = field.first;
      first.placeholder = "A-001";
      first.oninput = () => {
        field.first = first.value;
        update();
      };
      wrap.append(first);
      host.append(
        wrap,
        el(
          "small",
          null,
          tr(
            "Each list starts here. Use distinct prefixes on separate devices.",
            "새 명단마다 이 번호로 시작해요. 기기마다 다른 접두어를 쓰세요.",
          ),
        ),
      );
    } else {
      if (field.type === "choice") {
        const wrap = el(
            "label",
            null,
            tr("One choice per line", "한 줄에 한 항목씩"),
          ),
          options = el("textarea");
        options.rows = 4;
        options.id = "choiceList";
        options.autocomplete = "off";
        options.value = field.choices.join("\n");
        options.placeholder = tr("Design\nEngineering", "디자인\n개발");
        options.oninput = () => {
          field.choices = options.value
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
          update();
        };
        wrap.append(options);
        host.append(wrap);
      }
      const wrap = el("label", "fieldRequired"),
        check = el("input");
      check.type = "checkbox";
      check.id = "requiredField";
      check.checked = field.required;
      check.onchange = () => {
        field.required = check.checked;
        update();
      };
      wrap.append(check, tr("Required", "필수 입력"));
      host.append(wrap);
    }
    update();
  }
  $("formCustomize").onclick = () => {
    plan = structuredClone(saved);
    draft = new Map();
    active = 0;
    paint();
    modal.showModal();
    modal.scrollTop = 0;
    $("fieldPlan").firstElementChild.focus();
  };
  $("clearTrial").onclick = () => {
    draft.clear();
    update();
  };
  $("keepFields").onclick = () => {
    if (!ready) return;
    saved = ready;
    refresh();
    modal.close();
  };
  modal.addEventListener("close", () => {
    for (const id of [
      "fieldPlan",
      "fieldSettings",
      "fieldTrial",
      "trialResult",
    ])
      $(id).replaceChildren();
    plan = draft = ready = null;
  });
  return { value, reset };
}
