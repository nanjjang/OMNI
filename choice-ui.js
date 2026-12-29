import { tr } from "./locale.js";
import { contrast } from "./choices.js";
const $ = (id) => document.getElementById(id);
export function showChoices(table, col, row, select) {
  const host = $("choices");
  host.replaceChildren();
  if (!table || !col.conflicts?.length) return;
  const first = col.conflicts[0];
  const example = contrast(table, first, col.examples, row);
  if (!example) return;
  const title = document.createElement("strong");
  title.textContent = tr(
    "Which field should replace “" + first.value + "”?",
    "‘" + first.value + "’에 어떤 열을 쓸까요?",
  );
  const caption = document.createElement("small");
  if (example.index !== null)
    caption.textContent = tr(
      "Compare row " + (example.index + 1),
      example.index + 1 + "행에서 비교",
    );
  else
    caption.textContent = tr("Choose a column name", "열 이름으로 선택하세요");
  const list = document.createElement("div");
  list.className = "choiceCards";
  for (const [i, field] of example.fields.entries()) {
    const b = document.createElement("button");
    b.dataset.key = field.name;
    const label = document.createElement("span");
    label.textContent =
      field.name + (field.op !== "raw" ? " · " + field.op : "");
    b.append(label);
    if (example.index !== null) {
      const output = document.createElement("b");
      output.textContent = example.values[i] || tr("(empty)", "(비어 있음)");
      b.append(output);
    }
    b.onclick = () => select(first.refs[i]);
    list.append(b);
  }
  host.append(title, caption, list);
  return example.index;
}
