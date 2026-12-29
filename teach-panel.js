import { originHighlights, differingParts } from "./origins.js";
import { tr } from "./locale.js";
import { render } from "./engine.js";
import { maxOutput, maxExamples } from "./teaching.js";
import { partLabel } from "./piece-ui.js";
import { jobMessage } from "./job.js";

const $ = (id) => document.getElementById(id);
export function label(tag, text, cl) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cl) el.className = cl;
  return el;
}
const operationName = (name) => {
  const [type, n, d] = name.split(":");
  if (type === "part")
    return partLabel({ delimiter: decodeURIComponent(d), part: Number(n) });
  if (type === "number" || type === "word")
    return partLabel({ kind: type, group: Number(n) });
  return (
    {
      digits: tr("All digits", "숫자만"),
      upper: tr("Uppercase", "대문자"),
      lower: tr("Lowercase", "소문자"),
      user: tr("Email name", "이메일 이름"),
      domain: tr("Email domain", "이메일 도메인"),
      first: tr("First word", "첫 단어"),
      last: tr("Last word", "마지막 단어"),
      url: tr("URL encoding", "URL 인코딩"),
      slug: tr("URL slug", "주소용 이름"),
      trim: tr("Trim spaces", "앞뒤 공백 제거"),
    }[name] || name
  );
};
function describe(template) {
  return Array.from(template.matchAll(/\{\{([^{}]+)\}\}/g), (m) => {
    const [key, ...ops] = m[1].split("|");
    return [key, ...ops.map(operationName)].join(" → ");
  }).join("   /   ");
}
function code(template) {
  const el = label("code", "", "teachCode");
  for (const token of template.split(/(\{\{[^{}]+\}\})/g)) {
    if (token.startsWith("{{")) el.append(label("span", token));
    else el.append(document.createTextNode(token));
  }
  return el;
}
const snip = (value, n = 220) =>
  value.length > n ? value.slice(0, n) + "…" : value;

function spot(source, segments) {
  for (const { text, el } of source.values())
    el.textContent = snip(text) || "—";
  const marked = new Map();
  for (const [key, from, to] of segments) {
    if (!marked.has(key)) marked.set(key, []);
    marked.get(key).push([from, to]);
  }
  for (const [key, ranges] of marked) {
    const { text, el } = source.get(key);
    el.replaceChildren();
    let start = 0;
    for (const [from, to] of ranges.sort((a, b) => a[0] - b[0])) {
      if (to <= start) continue;
      if (from > start)
        el.append(document.createTextNode(text.slice(start, from)));
      el.append(label("mark", text.slice(Math.max(start, from), to)));
      start = to;
    }
    el.append(document.createTextNode(text.slice(start)));
  }
}
function answers(question, accept, source, valid) {
  const host = $("teachAnswers");
  const parts = differingParts(
    question.answers.map((a) => snip(a.value, maxOutput)),
  );
  const record = new Map([...source].map(([key, { text }]) => [key, text]));
  for (const [i, { value, rules }] of question.answers.entries()) {
    const b = label("button", "", "teachAnswer");
    const summary =
      rules.length > 1
        ? rules.length + tr(" matching rules", "개 규칙 일치")
        : describe(rules[0]);
    const answer = label("bdi", "");
    const [left, diff, right] = parts[i];
    if (value) answer.append(left, label("mark", diff), right);
    else answer.textContent = tr("(empty)", "(빈 값)");
    b.append(answer, label("small", summary));
    b.disabled = !value.trim() || value.length > maxOutput;
    if (!b.disabled) b.onclick = () => accept(question.index, value);
    b.onpointerenter = b.onfocus = () =>
      spot(source, originHighlights(record, rules, valid));
    b.onpointerleave = b.onblur = () => spot(source, []);
    host.append(b);
  }
}
function headline(badge, title) {
  $("teachBadge").textContent = badge;
  $("teachHead").textContent = title;
}
export function resetPreview() {
  for (const id of [
    "teachAnswers",
    "teachFocus",
    "teachMore",
    "teachRules",
    "teachErrors",
    "teachProblem",
  ])
    $(id).replaceChildren();
  for (const id of [
    "teachOther",
    "teachSkipped",
    "teachAlternatives",
    "teachLimit",
  ])
    $(id).hidden = true;
  $("teachApply").disabled = true;
  $("teachCount").textContent = "";
  $("teachSkipped").open = $("teachAlternatives").open = false;
}
export function guidance(issue, table, entries) {
  const messages = {
    incomplete: tr("Show two results", "원하는 결과 두 개를 알려주세요"),
    constant: tr("Try two different results", "서로 다른 결과를 알려주세요"),
    large: tr("Try shorter examples", "더 짧은 예시를 사용하세요"),
    unmatched: tr(
      "The examples don’t fit one rule",
      "하나의 규칙을 찾지 못했어요",
    ),
    working: tr("Checking rows…", "각 행을 확인하고 있어요…"),
  };
  headline(tr("RULE PREVIEW", "규칙 미리보기"), messages[issue]);
  const help = {
    incomplete: tr(
      "Use values from each row. Change the order, take part of a code or add your own text.",
      "각 행의 값을 순서를 바꿔 쓰거나, 코드 일부를 골라 문구와 섞어 보세요.",
    ),
    constant: tr(
      "Use a row where a value changes. To repeat a fixed phrase, type it in the main rule editor.",
      "값이 다른 행을 골라 보세요. 고정 문구는 기본 화면의 규칙 칸에 직접 입력하세요.",
    ),
    large: tr(
      "Use up to 100 columns and 256 characters per answer. Long fields or very complex patterns can exceed the search limit.",
      "열은 100개까지, 답은 256자까지 쓸 수 있어요. 원본 셀이 너무 길거나 복잡한 규칙은 직접 작성하세요.",
    ),
    unmatched: tr(
      "Check spaces, punctuation and case. Each changing part needs to come from a cell in the same row.",
      "공백, 구두점, 대소문자를 확인하세요. 바뀌는 부분은 같은 행의 값에서 가져와야 해요.",
    ),
    working: tr("You can keep editing.", "계속 수정해도 괜찮아요."),
  };
  $("teachFocus").textContent = help[issue];
  if (issue !== "incomplete") return;
  const example = entries.find((e) => !e.value.trim()) || entries[0];
  const record = table.rows[example.index];
  if (!record) return;
  const values = record.filter((v) => v.trim()).slice(0, 2);
  if (!values.length) return;
  const host = $("teachMore");
  host.append(
    label(
      "b",
      tr("An idea for row ", "예시 참고 · ") +
        (example.index + 1) +
        tr("", "행"),
    ),
  );
  host.append(
    label("code", values.map((v) => snip(v, 40)).join(" → "), "teachIdea"),
  );
}

function previewRows(table, examples, template, profile) {
  const more = $("teachMore");
  more.replaceChildren();
  const indexes = new Set(examples.map((e) => e.index));
  const rows = [];
  for (let i = 0; i < table.rows.length && rows.length < 4; i++)
    if (profile ? table.rows[i][profile.column] === "" : !indexes.has(i))
      rows.push(i);
  if (!rows.length) rows.push(...[...indexes].slice(0, 4));
  const values = render(
    { keys: table.keys, rows: rows.map((i) => table.rows[i]) },
    template,
  );
  const small = label("div", "", "teachSamples");
  rows.forEach((index, k) => {
    const line = label("div", "");
    line.append(
      label("small", String(index + 1).padStart(2, "0")),
      label("bdi", snip(values[k]) || tr("(empty)", "(빈 값)")),
    );
    small.append(line);
  });
  more.append(
    label(
      "b",
      profile
        ? tr("Filling these blanks", "채워질 빈칸")
        : indexes.has(rows[0])
          ? tr("Preview", "결과 미리보기")
          : tr("On other rows", "다른 행의 결과"),
    ),
    small,
  );
}

export function display({
  profile,
  table,
  examples,
  report,
  limited,
  accept,
  select,
  preferred,
}) {
  const { valid, failed, question } = report;
  const n = valid.length;
  const allow = examples.length < maxExamples;
  resetPreview();
  $("teachCount").textContent = n
    ? table.rows.length.toLocaleString() + tr(" rows checked", "행 확인 완료")
    : "";
  $("teachLimit").hidden = !limited;
  if (failed.length) {
    $("teachSkipped").hidden = false;
    $("teachMiss").textContent =
      failed.length +
      tr(" ruled out by the data", "개 규칙이 원본과 맞지 않아요");
    $("teachSkipped").open = !n;
    $("teachSkipped").classList.toggle("teachConflict", !n);
    for (const f of failed) {
      $("teachErrors").append(
        code(f.template),
        label("p", jobMessage(f.error)),
      );
    }
  }
  if (!n) {
    headline(
      tr("CHECK SOURCE", "원본 확인"),
      tr("No rule works on every row", "모두 적용할 수 있는 규칙이 없어요"),
    );
    $("teachFocus").textContent = tr(
      "See the failed rules below. Review the source or change an example.",
      "아래에 표시된 원본 행을 확인하거나 예시를 수정하세요.",
    );
    return;
  }
  const count =
    n + tr(n === 1 ? " MATCHING RULE" : " MATCHING RULES", "개 규칙 일치");
  const rules = $("teachAlternatives");
  const choose = (rule, focus = false) => {
    for (const b of $("teachRules").children)
      b.setAttribute("aria-pressed", String(b.dataset.rule === rule));
    select(rule);
    previewRows(table, examples, rule, profile);
    if (focus) {
      $("teachApply").focus();
      $("teachApply").scrollIntoView({ block: "nearest" });
    }
  };
  if (n === 1) {
    headline(count, tr("Check your rule", "규칙을 확인하세요"));
    $("teachFocus").append(
      code(valid[0]),
      label("p", describe(valid[0]), "teachDescription"),
    );
    choose(valid[0]);
    return;
  }
  rules.hidden = false;
  $("teachSummary").textContent =
    tr("Choose from ", "규칙 직접 선택 · ") + n + tr(" rules", "개");
  for (const template of valid) {
    const b = label("button", "", "teachRule");
    b.append(code(template), label("small", describe(template)));
    b.dataset.rule = template;
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => choose(template, true);
    $("teachRules").append(b);
  }
  if (question) {
    const { index } = question;
    headline(
      count,
      tr("Which result fits row ", "어떤 결과가 맞나요? · ") +
        (index + 1) +
        tr("?", "행"),
    );
    const used = new Set(
      valid.flatMap((t) =>
        Array.from(t.matchAll(/\{\{([^|{}]+)[^{}]*\}\}/g), (m) => m[1]),
      ),
    );
    const source = label("div", "", "teachInput");
    const sources = new Map();
    for (const [i, name] of table.keys.entries())
      if (used.has(name)) {
        const field = label("span", "");
        field.append(
          label("small", name),
          label("bdi", snip(table.rows[index][i]) || "—"),
        );
        source.append(field);
        sources.set(name, {
          el: field.lastElementChild,
          text: table.rows[index][i],
        });
      }
    $("teachFocus").append(source);
    if (allow) {
      answers(question, accept, sources, valid);
      $("teachOther").hidden = false;
      $("teachOther").onclick = () => accept(index, "");
    } else {
      $("teachFocus").append(
        label(
          "p",
          tr(
            "Eight examples used. Choose a rule below or remove an example.",
            "예시 8개를 사용했어요. 규칙을 직접 선택하거나 예시를 하나 지우세요.",
          ),
        ),
      );
      rules.open = true;
    }
  } else {
    headline(
      count,
      tr("Same results, different rules", "같은 결과를 내는 여러 규칙"),
    );
    $("teachFocus").textContent = tr(
      "These agree on every row here. Choose the rule that also fits your next file.",
      "지금 표에서는 결과가 같아요. 다음 파일에도 맞는 규칙을 고르세요.",
    );
    rules.open = true;
  }
  if (valid.includes(preferred)) {
    rules.open = true;
    choose(preferred);
  }
}
