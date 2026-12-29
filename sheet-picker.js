import { openBook } from "./xlsx.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
export async function chooseSheet(file, current = () => true) {
  const book = await openBook(file);
  if (!current()) return null;
  if (book.names.length === 1) return book.select();
  const dialog = $("sheets");
  $("sheetName").textContent = file.name;
  $("sheetProblem").textContent = "";
  let selected = null;
  return new Promise((resolve) => {
    const options = book.names.map((name, index) => {
      const button = document.createElement("button");
      const number = document.createElement("small");
      number.textContent = String(index + 1).padStart(2, "0");
      button.append(number, name);
      button.onclick = () => {
        try {
          selected = book.select(name);
          dialog.close();
        } catch (e) {
          $("sheetProblem").textContent = tr(
            e.message,
            e.message.startsWith("Formula detected")
              ? "이 시트에 수식이 있습니다. 값만 붙여넣거나 다른 시트를 선택하세요."
              : e.message,
          );
        }
      };
      return button;
    });
    $("worksheetList").replaceChildren(...options);
    dialog.onclose = () => {
      $("worksheetList").replaceChildren();
      $("sheetName").textContent = "";
      dialog.onclose = null;
      resolve(selected);
    };
    dialog.showModal();
    options[0].focus();
  });
}
