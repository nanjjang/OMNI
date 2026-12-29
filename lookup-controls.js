import { suggestKeys } from "./lookup.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);

function menu(values, chosen, label, action) {
  const sel = document.createElement("select");
  sel.setAttribute("aria-label", label);
  const missing = chosen && !values.includes(chosen);
  const prompt = new Option(
    missing ? tr("Missing · ", "누락 · ") + chosen : tr("Choose…", "열 선택"),
    "",
  );
  prompt.disabled = true;
  sel.add(prompt);
  for (const k of values) sel.add(new Option(k, k));
  sel.value = missing ? "" : chosen || "";
  sel.onchange = () => action(sel.value);
  return sel;
}

export function lookupControls(changed) {
  let left, right, keys, fields, locked;
  function renderKeys() {
    const host = $("joinKeys");
    host.replaceChildren();
    $("joinAddKey").hidden =
      keys.length === 2 ||
      locked ||
      Math.min(left.keys.length, right.keys.length) < 2;
    for (const [n, pair] of keys.entries()) {
      const row = document.createElement("div");
      row.className = "joinKey";
      function select(which, options, title) {
        const dropdown = menu(
          options,
          pair[which],
          title + " " + (n + 1),
          (v) => {
            pair[which] = v;
            renderFields();
            changed();
          },
        );
        dropdown.disabled = locked;
        dropdown.dataset.side = which;
        row.append(dropdown);
      }
      select("left", left.keys, tr("Source key", "원본 기준 열"));
      const bridge = document.createElement("span");
      bridge.textContent = "=";
      bridge.setAttribute("aria-hidden", "true");
      row.append(bridge);
      select("right", right.keys, tr("Reference key", "참조 기준 열"));
      if (n === 1 && !locked) {
        const remove = document.createElement("button");
        remove.textContent = "×";
        remove.setAttribute(
          "aria-label",
          tr("Remove second key", "두 번째 기준 열 삭제"),
        );
        remove.onclick = () => {
          keys.pop();
          renderKeys();
          renderFields();
          changed();
          $("joinAddKey").focus();
        };
        row.append(remove);
      }
      host.append(row);
    }
  }

  function renderFields() {
    const host = $("joinFields");
    const y = host.scrollTop;
    host.replaceChildren();
    const omit = new Set(keys.map((p) => p.right));
    let options = right.keys.filter((k) => !omit.has(k));
    if (locked) options = fields.map((x) => x.from);
    else fields = fields.filter((x) => options.includes(x.from));
    for (const from of options) {
      const item = document.createElement("div");
      item.className = "joinField";
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = from;
      box.checked = fields.some((x) => x.from === from);
      box.disabled = locked;
      const name = document.createElement("bdi");
      name.title = from;
      name.textContent = from;
      label.append(box, name);
      item.append(label);
      const alias = document.createElement("input");
      alias.type = "text";
      alias.maxLength = 512;
      alias.setAttribute(
        "aria-label",
        tr("New name for ", "새 이름 · ") + from,
      );
      alias.hidden = !box.checked;
      alias.disabled = locked;
      const active = fields.find((x) => x.from === from);
      if (active) alias.value = active.as;
      alias.oninput = () => {
        const field = fields.find((x) => x.from === from);
        if (!field) return;
        field.as = alias.value;
        changed();
      };
      box.onchange = () => {
        if (box.checked) {
          const names = new Set([...left.keys, ...fields.map((f) => f.as)]);
          let as = from;
          for (let i = 2; names.has(as); i++) as = from + " (" + i + ")";
          fields.push({ from, as });
          alias.value = as;
        } else fields = fields.filter((x) => x.from !== from);
        alias.hidden = !box.checked;
        updateCount();
        changed();
      };
      item.append(alias);
      host.append(item);
    }
    if (!options.length)
      host.textContent = tr(
        "No other fields to add.",
        "가져올 수 있는 열이 없어요.",
      );
    updateCount();
    host.scrollTop = y;
  }
  function updateCount() {
    $("joinFieldsCount").textContent = tr(
      fields.length + " selected",
      fields.length + "개 선택",
    );
  }
  $("joinAddKey").onclick = () => {
    keys.push({ left: "", right: "" });
    renderKeys();
    changed();
    $("joinKeys").lastElementChild.querySelector("select").focus();
  };
  $("joinAllow").onchange = changed;
  function reset() {
    left = right = fields = keys = null;
    $("joinFields").replaceChildren();
    $("joinKeys").replaceChildren();
  }
  function mount(base, reference, rule, fixed, prior) {
    left = base;
    right = reference;
    locked = fixed;
    keys = rule ? structuredClone(rule.on) : suggestKeys(left, right);
    if (!keys.length) keys.push({ left: "", right: "" });
    fields = rule ? structuredClone(rule.fields) : [];
    if (!rule) {
      const choices = right.keys.filter(
        (k) => !keys.some((pair) => pair.right === k),
      );
      for (const from of prior || choices.slice(0, 1)) {
        if (!choices.includes(from)) continue;
        let as = from;
        for (
          let i = 2;
          left.keys.includes(as) || fields.some((x) => x.as === as);
          i++
        )
          as = from + " (" + i + ")";
        fields.push({ from, as });
      }
    }
    $("joinFields").scrollTop = 0;
    $("joinAllow").checked = rule?.unmatched === "blank";
    $("joinAllow").disabled = locked;
    renderKeys();
    renderFields();
  }
  function value() {
    if (keys.some((k) => !k.left || !k.right)) return null;
    return {
      on: keys,
      fields,
      unmatched: $("joinAllow").checked ? "blank" : "stop",
    };
  }
  function addPair(pair) {
    if (locked || keys.length !== 1) return;
    keys.push(pair);
    renderKeys();
    renderFields();
    changed();
    $("joinKeys").lastElementChild.querySelector("select").focus();
  }
  return { value, mount, reset, addPair };
}
