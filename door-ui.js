import { compareArrivals } from "./door-review.js";
import {
  guestList,
  readRoll,
  rollTable,
  recordVisit,
  undoVisit,
  combineRolls,
  reconcileRoll,
} from "./attendance.js";
import { byId as $, action, el } from "./entry-fields.js";
import { drawPass } from "./pass.js";
import { read } from "./engine.js";
import { readCode, scanImage } from "./qr-reader.js";
import { doorCamera } from "./door-camera.js";
import { openBook, workbookSteps } from "./xlsx.js";
import { runJob, jobMessage } from "./job.js";
import { tr } from "./locale.js";

const filters = ["rollAll", "rollWaiting", "rollHere"];
const perPage = 5;
const fold = (s) => s.normalize("NFC").toLowerCase();
const localTime = (iso) =>
  new Date(iso).toLocaleTimeString(document.documentElement.lang, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
const present = (person) =>
  person.title + (person.details ? " · " + person.details : "");
const fileError = (e) =>
  e.message === "image"
    ? tr(
        "Choose a PNG, JPEG or WebP under 50 MB and 40 megapixels.",
        "50MB, 4천만 화소 이하의 PNG, JPEG, WebP를 고르세요.",
      )
    : tr(
        "No readable QR found. Try one clear pass or type its value.",
        "QR을 읽지 못했어요. 선명한 패스 한 장을 열거나 값을 입력하세요.",
      );

export function doorStudio({ download }) {
  const dialog = $("door"),
    review = $("rollReview"),
    feedback = $("gateFeedback");
  let roll,
    dirty = false,
    filter = 0,
    offset = 0,
    revision = 0,
    proposed = null,
    mode,
    example = false;
  const active = () => dialog.open && !review.open && !$("job").open;
  function issue(message) {
    $("doorIssue").textContent = message;
    if (message) {
      feedback.replaceChildren();
      delete feedback.dataset.type;
      $("doorIssue").scrollIntoView({ block: "nearest" });
    }
  }
  function signal(type, title, person = null, detail = "") {
    issue("");
    feedback.dataset.type = type;
    const text = el("div", "gateMessage");
    text.append(el("b", null, title));
    if (person) {
      const name = el("span", null, present(person));
      name.dir = "auto";
      text.append(name);
    }
    if (detail) text.append(el("small", null, detail));
    feedback.replaceChildren(text);
    if (person?.time && type === "new") {
      const at = person.time;
      feedback.append(
        action("gateUndo", tr("Undo", "되돌리기"), () => reverse(person, at)),
      );
    }
  }
  let sampleFile = null;
  function status() {
    $("tryTwoDesks").hidden = !(
      example &&
      (!roll.arrived || (sampleFile && !dirty))
    );
    $("tryTwoDesks").querySelector("span").textContent = tr(
      "Try merging two desks",
      "접수대 두 곳 합쳐 보기",
    );
    const n = roll.people.length,
      a = roll.arrived;
    $("arrivedCount").textContent = a.toLocaleString();
    const compact = n > 99;
    $("rollSize").classList.toggle("dense", compact);
    $("rollSize").textContent = compact ? a + "/" + n : a + " / " + n;
    $("rollTotal").textContent = " / " + n.toLocaleString();
    $("doorProgress").max = n;
    $("doorProgress").value = a;
    $("doorNote").textContent =
      tr("Checked in · ", "출석 · ") + Math.round((a / n) * 100) + "%";
    $("saveRoll").disabled = false;
    $("resetRoll").disabled = !a;
    $("rollWarning").textContent = dirty
      ? tr(
          "Unsaved check-ins. Save before leaving this tab.",
          "저장하지 않은 변경이 있어요. 탭을 닫기 전에 저장하세요.",
        )
      : tr(
          "The Excel file includes names, QR values and UTC arrival times.",
          "엑셀에 이름, QR 값, 도착 시각(UTC)이 포함돼요.",
        );
    $("rollWarning").classList.toggle("pending", dirty);
  }
  function drawRows() {
    filters.forEach((id, i) =>
      $(id).setAttribute("aria-pressed", String(i === filter)),
    );
    const q = fold($("guestSearch").value.trim());
    const focused = document.activeElement?.closest(".guestRow");
    const position = focused
      ? [...$("guestRows").children].indexOf(focused)
      : -1;
    const result = roll.people.filter(
      (p) =>
        (!filter || !!p.time === (filter === 2)) &&
        (!q ||
          [p.key, p.title, p.details, p.code].some((v) => fold(v).includes(q))),
    );
    const n = result.length;
    offset = Math.max(
      0,
      Math.min(offset, Math.floor((n - 1) / perPage) * perPage),
    );
    const list = $("guestRows");
    list.replaceChildren();
    if (!n)
      list.append(
        el(
          "li",
          "noGuest",
          q
            ? tr("No matching guests.", "검색 결과가 없어요.")
            : filter === 1
              ? tr("Everyone has arrived.", "모두 도착했어요.")
              : tr("No one has arrived yet.", "아직 도착한 사람이 없어요."),
        ),
      );
    for (const person of result.slice(offset, offset + perPage)) {
      const li = el("li", "guestRow");
      li.classList.toggle("isHere", !!person.time);
      const number = el("bdi", "guestCode", person.code || person.key);
      number.title = person.key;
      const info = el("div", "guestInfo"),
        title = el("b", null, person.title);
      title.dir = "auto";
      info.append(title);
      const desc = [
        person.details,
        person.code && person.code !== person.key ? person.key : "",
      ]
        .filter(Boolean)
        .join(" · ");
      if (desc) info.append(el("small", null, desc));
      const button = person.time
        ? action("reverseGuest", tr("Undo", "취소"), () => {
            if (
              confirm(
                tr("Undo check-in for ", "이 사람의 출석을 취소할까요 · ") +
                  person.title +
                  " (" +
                  person.key +
                  ")?",
              )
            )
              reverse(person, person.time);
          })
        : action("checkGuest", tr("Check in", "출석"), () =>
            accept(person.key),
          );
      button.setAttribute(
        "aria-label",
        button.textContent + " · " + person.title + " · " + person.key,
      );
      const clock = el("div", "guestClock");
      if (person.time) {
        const time = el("time", null, localTime(person.time));
        time.dateTime = person.time;
        time.title = person.time;
        clock.append(time);
      }
      clock.append(button);
      li.append(number, info, clock);
      list.append(li);
    }
    if (position >= 0)
      (
        list.children[
          Math.min(position, list.children.length - 1)
        ]?.querySelector("button") || $(filters[filter])
      ).focus({ preventScroll: true });
    $("guestPages").hidden = n <= perPage;
    $("guestBack").disabled = offset === 0;
    $("guestMore").disabled = offset + perPage >= n;
    $("guestRange").textContent =
      offset +
      1 +
      "–" +
      Math.min(offset + perPage, n) +
      " / " +
      n.toLocaleString();
  }
  function refresh(reset = false) {
    if (reset) {
      filter = offset = 0;
      $("guestSearch").value = $("gateCode").value = "";
      $("guestSearch").placeholder = tr("Find a guest", "이름·번호 검색");
    }
    status();
    drawRows();
  }
  function accept(value) {
    if (!active()) return;
    revision++;
    const { status: outcome, person } = recordVisit(roll, value);
    if (!person) {
      signal(
        "unknown",
        tr("No match", "명단에 없는 번호"),
        null,
        tr(
          "No entry changed. Check the exact QR value.",
          "기록을 바꾸지 않았어요. QR 값을 다시 확인하세요.",
        ),
      );
    } else {
      const first = outcome === "new";
      if (first) {
        sampleFile = null;
        dirty = true;
        refresh();
      }
      signal(
        outcome,
        first
          ? tr("Checked in", "출석 완료")
          : tr("Already checked in", "이미 출석했어요"),
        person,
        person.key + " · " + localTime(person.time),
      );
    }
  }
  function reverse(person, time) {
    if (!active() || !undoVisit(roll, person, time)) return;
    revision++;
    dirty = true;
    refresh();
    signal("neutral", tr("Check-in undone", "출석을 취소했어요"), person);
    $("gateCode").focus({ preventScroll: true });
  }
  const camera = doorCamera({
    video: $("gateFeed"),
    button: $("gateCamera"),
    label: $("gateCameraText"),
    active,
    accept,
    report: issue,
    starting: () => {
      revision++;
    },
  });
  $("gateManual").onsubmit = (e) => {
    e.preventDefault();
    const input = $("gateCode");
    if (input.value.trim()) {
      accept(input.value);
      input.value = "";
    }
    input.focus();
  };
  $("gatePicture").onclick = () => {
    revision++;
    camera.stop();
    $("gateImage").click();
  };
  $("gateImage").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || !active()) return;
    const version = ++revision;
    try {
      signal("neutral", tr("Reading QR…", "QR 확인 중…"));
      const value = await scanImage(file);
      if (version === revision && active()) accept(value);
    } catch (e) {
      if (version === revision && active()) issue(fileError(e));
    }
  };
  filters.forEach(
    (id, i) =>
      ($(id).onclick = () => {
        filter = i;
        offset = 0;
        drawRows();
      }),
  );
  $("guestSearch").oninput = () => {
    offset = 0;
    drawRows();
  };
  $("guestBack").onclick = () => {
    offset -= perPage;
    drawRows();
  };
  $("guestMore").onclick = () => {
    offset += perPage;
    drawRows();
  };
  function sample() {
    const canvas = $("samplePass");
    const person = example && roll.byKey.get("A-003");
    $("testArrival").hidden = !person;
    if (!person) {
      canvas.width = canvas.height = 1;
      return;
    }
    drawPass(canvas, {
      title: person.title,
      detail: person.details,
      code: person.code,
      qr: person.key,
      color: "jade",
      heading: "OPEN STUDIO",
    });
  }
  $("testArrival").onclick = () => {
    const canvas = $("samplePass");
    const value = readCode(
      canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height),
    );
    if (value == null) issue(fileError(new Error("unreadable")));
    else accept(value);
  };
  $("tryTwoDesks").onclick = () => {
    if (!example || !active()) return;
    revision++;
    camera.stop();
    if (!roll.arrived) {
      feedback.replaceChildren();
      delete feedback.dataset.type;
      issue("");
      sampleFile = readRoll(rollTable(roll));
      const at = (m) => new Date(2026, 3, 15, 9, m, 0);
      recordVisit(sampleFile, "A-003", at(15));
      recordVisit(sampleFile, "A-007", at(17));
      recordVisit(roll, "A-003", at(16));
      recordVisit(roll, "A-001", at(19));
      refresh(true);
      filter = 2;
      drawRows();
    }
    if (!sampleFile) return;
    const delta = combineRolls(roll, sampleFile);
    previewImport("merge", delta.roll, delta, sampleFile, true);
  };
  function previewImport(kind, next, delta, other, demo = false) {
    camera.stop();
    const merge = kind === "merge";
    const changed = merge ? delta.added + delta.earlier : 0;
    proposed = { kind, next, demo };
    $("compareArrivals").replaceChildren();
    $("reviewRollTitle").textContent = merge
      ? tr("Merge attendance", "출석 기록 병합")
      : tr("Open attendance", "출석부 열기");
    $("reviewRollText").textContent = merge
      ? tr(
          "All names and badges match. Keep the earliest time for each person.",
          "이름과 명찰이 모두 일치해요. 사람마다 가장 이른 도착 시간을 남깁니다.",
        )
      : tr(
          "This opens a separate attendance list. Your original table stays in place.",
          "별도 출석부를 열어요. 원본 표는 그대로 유지합니다.",
        );
    const lines = merge
      ? [
          [tr("New check-ins", "추가 출석"), delta.added],
          [tr("On both lists", "양쪽 모두 출석"), delta.both],
          [tr("Earlier time in file", "더 이른 시각으로 변경"), delta.earlier],
        ]
      : [
          [tr("Guests", "전체"), next.people.length],
          [tr("Checked in", "출석"), next.arrived],
        ];
    const box = $("rollChanges");
    box.replaceChildren(
      ...lines.map(([name, count]) => {
        const item = el("div");
        item.append(el("span", null, name), el("b", null, count));
        return item;
      }),
    );
    if (merge) {
      compareArrivals($("compareArrivals"), roll, other, next, demo);
      if (demo) {
        $("reviewRollTitle").textContent = tr(
          "Two desks · Demo",
          "두 접수대 병합 예시",
        );
        $("reviewRollText").textContent = tr(
          "Two guests at each desk. Maya checked in twice. OMNI keeps her first visit.",
          "두 곳에서 두 명씩 출석했어요. 김하늘 님은 두 곳을 방문해 첫 시각만 남겨요.",
        );
      }
      $("reviewRollNote").textContent = changed
        ? tr(
            "Check the desk clocks before combining. The files on disk stay unchanged.",
            "병합 전 각 접수대의 시계가 맞는지 확인하세요. 원래 파일은 바뀌지 않아요.",
          )
        : tr(
            "This file adds no new or earlier check-ins.",
            "새로 추가하거나 앞당길 출석 기록이 없어요.",
          );
    } else {
      const names = next.people
        .slice(0, 3)
        .map((p) => p.title)
        .join(" · ");
      $("reviewRollNote").textContent =
        (dirty
          ? tr(
              "Opening this list discards unsaved attendance. ",
              "열면 저장하지 않은 출석 기록이 사라져요. ",
            )
          : "") + names;
    }
    $("acceptRoll").textContent = merge
      ? tr("Merge", "병합")
      : tr("Open list", "명단 열기");
    $("acceptRoll").disabled = merge && !changed;
    review.showModal();
    review.scrollTop = 0;
  }
  $("resetRoll").onclick = () => {
    if (!active() || !roll.arrived) return;
    revision++;
    camera.stop();
    proposed = { kind: "clear" };
    $("compareArrivals").replaceChildren();
    $("reviewRollTitle").textContent = tr(
      "Clear check-in times?",
      "출석 기록을 초기화할까요?",
    );
    $("reviewRollText").textContent = tr(
      "Mark everyone as waiting. Keep guest names and passes. Saved files on disk stay unchanged.",
      "모두 도착 전으로 바꿉니다. 참가자 명단과 패스, 이미 저장한 파일은 그대로 유지해요.",
    );
    const item = el("div");
    item.append(
      el("span", null, tr("Check-ins to clear", "초기화할 출석 수")),
      el("b", null, roll.arrived),
    );
    $("rollChanges").replaceChildren(item);
    $("reviewRollNote").textContent = dirty
      ? tr(
          "There are unsaved changes. To keep a copy, cancel and save Excel first.",
          "저장하지 않은 기록이 있어요. 복사본이 필요하면 취소한 다음 엑셀로 저장하세요.",
        )
      : "";
    $("acceptRoll").textContent = tr("Clear times", "기록 초기화");
    $("acceptRoll").disabled = false;
    review.showModal();
    review.scrollTop = 0;
  };
  $("acceptRoll").onclick = () => {
    if (!proposed) return;
    const { kind, next, demo } = proposed;
    proposed = null;
    review.close();
    if (kind === "clear") {
      const previous = roll,
        pending = dirty,
        table = rollTable(roll);
      for (const row of table.rows) row[4] = "";
      roll = readRoll(table);
      dirty = true;
      revision++;
      open();
      signal(
        "neutral",
        tr("All guests marked as waiting", "모두 도착 전으로 바꿨어요"),
      );
      feedback.append(
        action("gateUndo", tr("Undo", "되돌리기"), () => {
          if (!active()) return;
          const saved = !dirty;
          revision++;
          roll = previous;
          dirty = pending || saved;
          refresh(true);
          signal("neutral", tr("Check-ins restored", "출석 기록을 복원했어요"));
        }),
      );
      return;
    }
    roll = next;
    revision++;
    dirty = kind === "merge";
    example = demo;
    sampleFile = null;
    open();
    if (dirty) {
      filter = 2;
      drawRows();
    }
    signal(
      "neutral",
      dirty
        ? tr("Lists merged", "명단 병합 완료")
        : tr("Attendance opened", "출석부 열기 완료"),
      null,
      roll.arrived + " / " + roll.people.length,
    );
    if (dirty && innerWidth <= 760)
      $("doorGuests").scrollIntoView({ block: "start" });
  };
  review.onclose = () => {
    if (!review.open) {
      proposed = null;
      $("reviewRollNote").textContent = "";
      $("compareArrivals").replaceChildren();
    }
  };
  $("saveRoll").onclick = async () => {
    camera.stop();
    revision++;
    issue("");
    const table = rollTable(roll);
    const columns = table.keys.map((name) => ({
      name,
      template: "{{" + name + "}}",
    }));
    const result = await runJob(
      tr("Saving attendance", "출석부 저장 중"),
      table.rows.length,
      workbookSteps(table, columns, true),
      issue,
    );
    if (result != null) {
      download(result, "OMNI-Attendance.xlsx");
      dirty = false;
      status();
    }
  };
  function choose(kind) {
    revision++;
    camera.stop();
    mode = kind;
    $("rollFile").click();
  }
  $("loadRoll").onclick = () => choose("open");
  $("mergeRoll").onclick = () => choose("merge");
  $("rollFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const version = ++revision,
      kind = mode;
    try {
      const book = await openBook(file);
      if (version !== revision) return;
      if (book.names.length !== 1)
        throw Error(
          tr(
            "Use the single worksheet from Save Excel.",
            "‘엑셀 저장’으로 받은 시트 한 장짜리 파일을 여세요.",
          ),
        );
      const other = readRoll(read(book.select().csv));
      if (kind === "merge") {
        const delta = combineRolls(roll, other);
        previewImport(kind, delta.roll, delta, other);
      } else previewImport(kind, other);
    } catch (e) {
      if (version !== revision) return;
      if (dialog.open) issue(jobMessage(e));
      else alert(jobMessage(e));
    }
  };
  function open() {
    camera.stop();
    issue("");
    feedback.replaceChildren();
    delete feedback.dataset.type;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    refresh(true);
    sample();
  }
  function show(state, demo = false) {
    revision++;
    if (!state?.table) {
      if (roll) open();
      else choose("open");
      return;
    }
    const { table, columns, layout, range } = state;
    const next = guestList(table, columns, layout, range);
    const updated = reconcileRoll(roll, next);
    if (!updated) {
      open();
      previewImport("replace", next);
      $("reviewRollText").textContent = tr(
        "Some checked-in badges have changed or disappeared. Open this new list without previous check-ins? Cancel to keep the previous list open.",
        "출석 처리한 명찰이 바뀌거나 사라졌어요. 이전 출석 기록을 제외하고 새 명단을 열까요? 취소하면 기존 출석부로 돌아가요.",
      );
      return;
    }
    roll = updated;
    example = demo;
    sampleFile = null;
    open();
  }
  function stop() {
    camera.stop();
    revision++;
  }
  dialog.addEventListener("cancel", stop);
  $("closeDoor").addEventListener("click", stop);
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    stop();
    $("guestRows").replaceChildren();
    $("guestSearch").value = $("gateCode").value = "";
    $("samplePass").width = $("samplePass").height = 1;
    feedback.replaceChildren();
  });
  function warn(event) {
    if (dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  }
  window.addEventListener("beforeunload", warn);
  return {
    show,
    pending: () => dirty,
    leave: () => window.removeEventListener("beforeunload", warn),
  };
}
