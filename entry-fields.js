import { tr } from "./locale.js";
export const byId = (id) => document.getElementById(id);
export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
export function action(cls, text, fn) {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
}

export function valueList(keys, row) {
  const dl = el("dl", "entryPairs");
  keys.forEach((key, i) => {
    const term = el("dt", null, key),
      detail = el("dd", null, row[i] || "—");
    term.dir = detail.dir = "auto";
    dl.append(term, detail);
  });
  return dl;
}
const shortList = (field) =>
  field.choices.length <= 4 &&
  field.required &&
  field.choices.every((x) => x.length <= 16);

// Builder preview and live tool use identical controls. Only strings and
// Maps cross this boundary. Source names are never selectors or markup.
export function drawFields(host, form, record, onChange) {
  const controls = new Map();
  host.replaceChildren();
  for (const [i, field] of form.fields.entries()) {
    const { key, type, required } = field,
      serial = type === "serial",
      value = record.get(key) ?? "";
    const id = host.id + "-" + i;
    const radio = type === "choice" && shortList(field);
    const group = el(radio ? "fieldset" : "div", "entryField field-" + type);
    const label = el(radio ? "legend" : "label", "fieldLabel");
    const title = el("bdi", null, key);
    label.append(title);
    if (serial || !required)
      label.append(
        el(
          "small",
          null,
          serial ? tr("Automatic", "자동") : tr("Optional", "선택 사항"),
        ),
      );
    group.append(label);
    let input;
    function change(v) {
      group.classList.remove("hasIssue");
      input?.removeAttribute("aria-invalid");
      record.set(key, v);
      onChange();
    }
    if (radio) {
      const set = el("div", "entryTiles");
      for (const item of field.choices) {
        const tile = el("label");
        const option = el("input");
        option.type = "radio";
        option.value = item;
        option.checked = item === value;
        option.required = true;
        option.name = id;
        option.onchange = () => {
          if (option.checked) change(item);
        };
        option.autocomplete = "off";
        const text = el("span", null, item);
        text.dir = "auto";
        tile.append(option, text);
        set.append(tile);
      }
      input = set.querySelector("input:checked") || set.querySelector("input");
      group.append(set);
    } else {
      label.htmlFor = id;
      if (type === "choice") {
        input = el("select");
        input.add(new Option(tr("Choose…", "선택하세요"), ""));
        for (const option of field.choices)
          input.add(new Option(option, option));
      } else {
        input = el(type === "note" ? "textarea" : "input");
        if (type === "note") input.rows = 3;
        if (serial) {
          input.readOnly = true;
          input.tabIndex = -1;
        } else input.placeholder = tr("Enter ", "") + key + tr("", " 입력");
      }
      input.id = id;
      input.autocomplete = "off";
      input.dir = "auto";
      input.value = value;
      input.required = !!required;
      input.oninput = () => change(input.value);
      group.append(input);
    }
    controls.set(key, input);
    host.append(group);
    // Keep blank values explicit. A field may become a dropdown between
    // preview renders and an old, unselectable draft should never be applied.
    record.set(key, radio ? (input.checked ? input.value : "") : input.value);
  }
  return {
    focus(key) {
      const target =
        key == null
          ? [...controls.values()].find((c) => !c.readOnly)
          : controls.get(key);
      if (key != null && target) {
        target.setAttribute("aria-invalid", "true");
        target.closest(".entryField").classList.add("hasIssue");
      }
      target?.focus();
    },
  };
}
