import { sheetReview } from "./notes-review-ui.js";
import { trackNotes } from "./intake-trace.js";
import { noteEditor } from "./intake-edit.js";
import { byId as $, el } from "./entry-fields.js";
import { tr } from "./locale.js";
import { intake, stageTransfer } from "./intake.js";
import { bulkInput } from "./bulk-input.js";
import { workbookSteps } from "./xlsx.js";
import { runJob } from "./job.js";

const modes = () => ({
  auto: tr("Detect automatically", "자동 인식"),
  cards: tr("Labelled cards", "항목별 메모"),
  messages: tr("Repeated messages", "반복 메시지"),
  csv: tr("Comma (CSV)", "쉼표 (CSV)"),
  tsv: tr("Tab (TSV)", "탭 (TSV)"),
  semi: tr("Semicolon", "세미콜론"),
  pipe: tr("Vertical bar", "세로 막대"),
  lines: tr("One value per line", "한 줄에 한 값"),
  json: "JSON / JSONL",
  markdown: tr("Markdown table", "마크다운 표"),
});
function samples() {
  return {
    cards: [
      tr("Workshop notes", "워크숍 메모"),
      tr("The same labels in a different order", "순서가 다른 메모를 한 표로"),
      tr(
        "Time: 09:00\nSession: Sketching with light\nRoom: East studio\nCode: 0042\n\nRoom: East studio\nCode: 0058\nTime: 09:45\nSession: A tiny weather station\n\nTime: 14:10\nRoom: Listening room\nSession: Recording rain\nCode: 0136",
        "시각: 09:00\n수업: 빛으로 그리는 스케치\n장소: 동쪽 작업실\n번호: 0042\n\n장소: 동쪽 작업실\n번호: 0058\n시각: 09:45\n수업: 손바닥 기상 관측소\n\n시각: 14:10\n장소: 소리방\n수업: 빗소리 채집\n번호: 0136",
      ),
    ],
    grid: [
      tr("Cells without a header", "제목 행이 없는 표"),
      tr("Keep the first row and leading zeros", "첫 줄과 앞자리 0 유지"),
      tr(
        "0007\tMaya Chen\tSeoul\n0019\tJun Park\tParis\n0036\tSam Lee\tLima",
        "0007\t김하늘\t서울\n0019\t박지우\t대전\n0036\t이유진\t부산",
      ),
    ],
    messages: [
      tr("Order messages", "주문 메시지"),
      tr("Split repeated lines into fields", "한 줄씩 들어온 주문을 열로 분리"),
      tr(
        "Order=007 | Item=Blue pencil | Qty=5\nOrder=008 | Item=Pocket notebook | Qty=12\nOrder=012 | Item=Marker | Qty=4",
        "주문=007 | 품목=파란 연필 | 수량=5\n주문=008 | 품목=수첩 | 수량=12\n주문=012 | 품목=마커 | 수량=4",
      ),
    ],
  };
}
const help = (plan) => {
  if (!plan)
    return tr(
      "Paste cells, messages or notes. Leave a blank line between cards.",
      "표나 메시지, 메모를 붙여 넣으세요. 메모 사이는 한 줄 비워 두세요.",
    );
  if (plan.kind === "cards")
    return tr(
      "Each card becomes one row. Labels can change order. Use a blank line between cards.",
      "메모 하나가 한 행이 돼요. 항목 순서는 달라도 돼요. 메모 사이는 한 줄 비워 두세요.",
    );
  if (plan.kind === "messages")
    return tr(
      "The repeated labels form a reusable line pattern in Studio.",
      "반복되는 항목은 스튜디오에서 다시 쓸 수 있는 줄 패턴이 돼요.",
    );
  if (plan.header === null)
    return tr(
      "Field names come from the pasted text.",
      "붙여 넣은 자료의 항목 이름을 사용해요.",
    );
  return plan.header
    ? tr(
        "The first row names the fields. Choose Data to keep it as a record.",
        "첫 줄을 열 이름으로 써요. 한 행으로 담으려면 ‘데이터’를 선택하세요.",
      )
    : tr(
        "The first row stays in the data. Choose Headers to use it for names.",
        "첫 줄도 데이터에 포함해요. 열 이름으로 쓰려면 ‘열 이름’을 선택하세요.",
      );
};

export function pasteStudio({ use, guide, download, practice }) {
  const dialog = $("intake"),
    raw = $("intakeRaw"),
    type = $("intakeType");
  const grid = $("intakeGrid");
  let plan = null,
    header = null,
    timer,
    offset = 0;
  const pageSize = () =>
    Math.max(1, Math.min(9, Math.floor(180 / plan.table.keys.length)));
  const number = (n) => n.toLocaleString();
  let example = false;
  const trail = trackNotes({
    get: () => plan,
    page(i) {
      const start = Math.floor(i / pageSize()) * pageSize();
      if (start === offset) return;
      offset = start;
      preview();
    },
  });
  const notes = noteEditor({
    get: () => plan,
    show({ source, kind, r, c }, message) {
      const oldX = grid.scrollLeft,
        oldY = grid.scrollTop;
      raw.value = source;
      type.value = kind;
      example = false;
      state(r);
      if (!plan) return;
      grid.scrollLeft = oldX;
      grid.scrollTop = oldY;
      $("intakeChanges").textContent = message;
      const b = grid.querySelector(
        '[data-row="' + r + '"][data-col="' + c + '"]',
      );
      if (b) {
        b.focus({ preventScroll: true });
      }
      const index = plan.lines[r][c];
      raw.scrollTop =
        index * parseFloat(getComputedStyle(raw).lineHeight) -
        raw.clientHeight * 0.4;
    },
  });
  const exchange = sheetReview({
    practice,
    get: () => plan,
    download,
    commit: notes.commit,
  });
  const overflow = () => {
    const gap = grid.scrollWidth - grid.clientWidth;
    $("intakeShift").hidden = gap < 2;
    $("intakeLeft").disabled = grid.scrollLeft < 2;
    $("intakeRight").disabled = grid.scrollLeft >= gap - 2;
    $("intakeShift").firstElementChild.textContent = tr(
      "More fields",
      "옆으로 더 보기",
    );
  };
  new ResizeObserver(overflow).observe(grid);
  grid.addEventListener("scroll", overflow, { passive: true });
  $("intakeLeft").onclick = () =>
    grid.scrollBy({ left: -grid.clientWidth * 0.77 });
  $("intakeRight").onclick = () =>
    grid.scrollBy({ left: grid.clientWidth * 0.77 });
  $("intakeText").onclick = () => {
    if (plan?.lines)
      download(
        new Blob([raw.value], { type: "text/plain;charset=utf-8" }),
        "OMNI-Notes.txt",
      );
  };
  function preview() {
    const { keys, rows } = plan.table;
    const size = pageSize();
    const table = el("table");
    const head = table.createTHead().insertRow();
    const canEdit = !!plan.lines;
    $("intakeEditTip").hidden = !canEdit;
    $("reviewNotes").hidden = !canEdit || keys.length < 2;
    $("reviewNotes").querySelector("span").textContent = tr(
      "Share & review edits",
      "수정 주고받기",
    );
    dialog.querySelector(".noteActions").hidden = !canEdit;
    const draw = (line, values, tag, row) => {
      for (const [column, item] of values.entries()) {
        const cell = el(tag);
        if (tag === "th") cell.scope = "col";
        const long = item.length > 280;
        const content = el("bdi", null, long ? item.slice(0, 279) + "…" : item);
        cell.append(
          canEdit && tag === "td" && column > 0
            ? notes.button(row, column - 1, content)
            : content,
        );
        if (item) cell.title = item.slice(0, 2000);
        line.append(cell);
      }
    };
    draw(head, ["#", ...keys], "th");
    const body = table.createTBody();
    rows.slice(offset, offset + size).forEach((row, i) => {
      draw(
        body.insertRow(),
        [number(offset + i + 1), ...row],
        "td",
        offset + i,
      );
    });
    grid.replaceChildren(table);
    trail.ready();
    overflow();
    grid.scrollTop = 0;
    $("intakePager").hidden = rows.length <= size;
    $("intakeBack").disabled = offset === 0;
    $("intakeNext").disabled = offset + size >= rows.length;
    $("intakeRange").textContent =
      number(offset + 1) +
      "–" +
      number(Math.min(offset + size, rows.length)) +
      " / " +
      number(rows.length);
    $("intakeSummary").textContent = tr(
      number(rows.length) +
        (rows.length === 1 ? " record" : " records") +
        " · " +
        number(keys.length) +
        (keys.length === 1 ? " field" : " fields"),
      number(rows.length) + "행 · " + number(keys.length) + "열",
    );
    $("intakeDetected").textContent = modes()[plan.kind];
  }
  function enable(value) {
    $("intakeGuide").disabled =
      $("intakeUse").disabled =
      $("intakeExcel").disabled =
        !value;
  }
  function trouble(message) {
    $("intakeResult").hidden = $("intakeSamples").hidden = true;
    $("intakeProblem").hidden = false;
    $("intakeError").textContent = message;
    $("intakeAdvice").textContent = tr(
      "Correct the text or choose a different format.",
      "자료를 수정하거나 읽기 형식을 바꿔 보세요.",
    );
    enable(false);
  }
  function state(position = 0) {
    clearTimeout(timer);
    dialog.querySelector(".noteActions").hidden = true;
    offset = 0;
    plan = null;
    enable(false);
    grid.replaceChildren();
    trail.clear();
    grid.scrollLeft = 0;
    $("intakeProblem").hidden = true;
    $("intakeError").textContent = "";
    $("intakeFirst").hidden = header == null;
    $("intakeClear").disabled = !raw.value;
    try {
      plan = intake(raw.value, { kind: type.value, header });
      $("intakeSamples").hidden = !!plan;
      $("intakeResult").hidden = !plan;
      $("intakeAdvice").textContent = help(plan);
      $("intakeFirst").hidden = plan?.header == null;
      if (!plan) return;
      offset = Math.floor(position / pageSize()) * pageSize();
      preview();
      enable(true);
    } catch (e) {
      trouble(e.message);
    } finally {
      const first = plan?.header ?? header;
      $("intakeHeaders").setAttribute("aria-pressed", String(first === true));
      $("intakeData").setAttribute("aria-pressed", String(first === false));
    }
  }
  function update() {
    notes.clear();
    example = false;
    clearTimeout(timer);
    if (!raw.value.trim()) header = null;
    if (raw.value.length < 25000) return state();
    plan = null;
    enable(false);
    $("intakeSummary").textContent = tr("Reading…", "읽는 중…");
    grid.replaceChildren();
    trail.clear();
    $("intakePager").hidden = true;
    timer = setTimeout(state, 155);
  }
  function fill(value, isSample = false) {
    example = isSample;
    notes.clear();
    type.value = "auto";
    header = null;
    raw.value = value;
    state();
    raw.focus({ preventScroll: true });
    raw.setSelectionRange(0, 0);
    raw.scrollTop = raw.scrollLeft = 0;
  }
  function open(value = "", isSample = false) {
    if (dialog.open) return;
    const trials = samples();
    for (const b of $("intakeSamples").querySelectorAll("button")) {
      const [title, hint, content] = trials[b.dataset.try];
      b.querySelector("b").textContent = title;
      b.querySelector("small").textContent = hint;
      b.onclick = () => fill(content, true);
    }
    type.replaceChildren(
      ...Object.entries(modes()).map(
        ([value, label]) => new Option(label, value),
      ),
    );
    $("intakePrivate").lastElementChild.textContent = tr(
      "Guide and Excel leave the current workspace intact.",
      "가이드와 엑셀은 지금 작업 중인 표를 바꾸지 않아요.",
    );
    raw.placeholder = tr(
      "Paste here\n\nFor example\nName: Maya Chen\nCity: Seoul",
      "여기에 붙여 넣으세요\n\n예시\n이름: 김하늘\n도시: 서울",
    );
    dialog.showModal();
    fill(value, isSample);
    dialog.querySelector(".intakeBody").scrollTop = 0;
  }
  raw.addEventListener("paste", (e) => {
    if (example && e.clipboardData?.getData("text/plain")) raw.select();
  });
  bulkInput(raw);
  raw.oninput = update;
  type.onchange = () => {
    notes.clear();
    header = null;
    state();
  };
  $("intakeHeaders").onclick = () => {
    header = true;
    state();
  };
  $("intakeData").onclick = () => {
    header = false;
    state();
  };
  $("intakeBack").onclick = () => {
    if (!plan) return;
    offset = Math.max(0, offset - pageSize());
    preview();
  };
  $("intakeNext").onclick = () => {
    if (!plan) return;
    offset += pageSize();
    preview();
  };
  $("intakeClear").onclick = () => fill("");
  $("intakeGuide").onclick = () => {
    if (plan) guide(plan.table);
  };
  $("intakeExcel").onclick = async () => {
    if (!plan) return;
    const { table } = plan;
    const data = await runJob(
      tr("Building workbook", "엑셀 파일 만드는 중"),
      table.rows.length,
      workbookSteps(table, null, true),
      trouble,
    );
    if (data) download(data, "OMNI-Paste.xlsx");
  };
  $("intakeUse").onclick = () => {
    if (!plan) return;
    try {
      const next = stageTransfer(plan);
      if (use(next)) dialog.close();
    } catch (e) {
      trouble(e.message);
    }
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    clearTimeout(timer);
    plan = null;
    header = null;
    notes.clear();
    raw.value = "";
    grid.replaceChildren();
    trail.clear();
    $("intakeError").textContent = $("intakeSummary").textContent = "";
  };
  $("pasteKeys").textContent = navigator.platform.includes("Mac")
    ? "⌘ V"
    : "Ctrl V";
  $("pasteData").onclick = () => open();
  $("tryCards").onclick = () => open(samples().cards[2], true);
  $("chooseData").onclick = () => $("open").click();
  // Rely on the explicit paste event. Never read the clipboard on start.
  document.addEventListener("paste", (e) => {
    if (
      e.defaultPrevented ||
      document.body.classList.contains("runner") ||
      document.querySelector("dialog[open]") ||
      e.target?.closest?.(
        "input,textarea,select,[contenteditable],#sheet,#out,#resultViews",
      )
    )
      return;
    const text = e.clipboardData?.getData("text/plain");
    if (!text?.trim()) return;
    e.preventDefault();
    open(text);
  });
  return {
    reviewTable: exchange.table,
    demo: () => open(samples().cards[2], true),
    reply: (relay = false) => {
      const notes = samples().cards[2].split("\n\n");
      notes.push(
        tr(
          "Code: 0220\nTime: 18:00\nRoom: Loft\nSession: Staff rehearsal",
          "번호: 0220\n시각: 18:00\n장소: 다락방\n수업: 내부 리허설",
        ),
      );
      open(
        notes
          .map((s, i) => s + tr("\nTeam: Crew ", "\n담당: 준비팀 ") + (i + 1))
          .join("\n\n"),
        true,
      );
      return exchange.open(relay ? "relay" : "page");
    },
    roundtrip: () => {
      open(samples().cards[2], true);
      return exchange.open(true);
    },
  };
}
