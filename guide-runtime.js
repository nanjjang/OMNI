// The standalone file and the live Studio preview use this exact runtime.
// Its only variable input is a deliberately projected table. No workbook,
// author configuration, imports, fetches or storage are needed to read it.
import { publicCopy, visitIndex, safeJSON } from "./guide-data.js";
const $ = (id) => document.getElementById(id);
const icons = __READER_ICONS__;
const icon = (name) => {
  const holder = document.createElement("template");
  holder.innerHTML = icons[name];
  return holder.content.firstElementChild;
};
function node(tag, cls = "", value) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (value != null) e.textContent = value;
  return e;
}
const direction = (tag, cls, value) => {
  const e = node(tag, cls, value);
  e.dir = "auto";
  return e;
};
function button(name, mark, click, label = true) {
  const b = node("button");
  b.type = "button";
  b.append(icon(mark));
  b.onclick = click;
  if (label) b.append(node("span", "", name));
  else {
    b.title = name;
    b.setAttribute("aria-label", name);
  }
  return b;
}
function file(source, selection) {
  if (!selection.length) throw Error("No records selected");
  const data = publicCopy(source, selection);
  const title = data.title
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  // The reader source and font asset are immutable build inputs. In
  // particular never save a clone of the live DOM or of its old JSON.
  return new Blob(
    [
      '<!doctype html><html lang="',
      data.language,
      '"><head><meta charset="utf-8">',
      '<meta name="referrer" content="no-referrer">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'\">",
      "<title>",
      title,
      ' · OMNI</title><style id="typefaces">',
      $("typefaces").textContent,
      "</style><style>body{margin:0;background:#f8f8f6}#omniReader{min-height:100dvh}</style></head><body>",
      '<main id="omniReader"></main><noscript>Open this guide in a browser with JavaScript enabled.</noscript>',
      '<script type="application/json" id="guidePayload">',
      safeJSON(data),
      "</script>",
      '<script id="guideRuntime">',
      $("guideRuntime").textContent,
      "</script></body></html>",
    ],
    { type: "text/html;charset=utf-8" },
  );
}
function mount(host, data, settings = {}) {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  const { keys, rows, heading, group, lead } = data;
  const tr = (en, ko) => (data.language === "ko" ? ko : en);

  const { groups, filter } = visitIndex(data);
  const picks = new Set(settings.picks);
  const limit = 18;
  let query = "",
    category = null,
    only = false,
    sort = settings.sort ?? -1,
    reverse = settings.reverse ?? false,
    visible = [],
    offset = 0,
    layout = data.layout;
  const book = node("div", "reader");
  book.lang = data.language;
  book.dataset.color = data.tone;
  book.dataset.theme =
    settings.theme ??
    (matchMedia("(prefers-color-scheme:dark)").matches ? "night" : "day");
  const wrap = node("div", "wrap");
  const head = node("header");
  const artwork = node("div", "art");
  artwork.setAttribute("aria-hidden", "true");
  artwork.innerHTML = __READER_ART__;
  const brand = node("div", "brand");
  brand.append(
    icon("BookOpen"),
    node("span", "", tr("Offline guide", "오프라인 가이드")),
  );
  const top = node("div", "top");
  const mode = button(
    "",
    "Moon",
    () => {
      book.dataset.theme = book.dataset.theme === "night" ? "day" : "night";
      dark();
    },
    false,
  );
  function dark() {
    const night = book.dataset.theme === "night";
    const message = night
      ? tr("Use light theme", "밝은 테마")
      : tr("Use dark theme", "어두운 테마");
    mode.title = message;
    mode.setAttribute("aria-label", message);
    mode.replaceChildren(icon(night ? "Sun" : "Moon"));
  }
  dark();
  top.append(brand, mode);
  const title = direction("h1", "", data.title);
  const intro = direction("p", "", data.summary);
  head.append(artwork, top, title);
  if (data.summary) head.append(intro);
  const tools = node("div", "toolbar");
  const find = node("label", "search");
  const text = node("input");
  text.type = "search";
  text.autocomplete = "off";
  text.spellcheck = false;
  text.dir = "auto";
  text.placeholder = tr("Search this guide", "가이드 검색");
  text.setAttribute("aria-label", text.placeholder);
  text.maxLength = 200;
  text.oninput = () => {
    query = text.value;
    fromTop();
  };
  const clear = button(
    tr("Clear search", "검색어 지우기"),
    "X",
    () => {
      query = text.value = "";
      fromTop();
      text.focus();
    },
    false,
  );
  find.append(icon("Search"), text, clear);
  const toggle = button(tr("My picks", "내 목록"), "Bookmark", () => {
    only = !only;
    if (only) {
      query = text.value = "";
      category = null;
    }
    fromTop();
  });
  toggle.id = "myPicks";
  const saved = node("b", "pickCount");
  toggle.append(saved);
  const share = button(tr("Save a copy", "사본 저장"), "Download", () =>
    confirmCopy(),
  );
  share.className = "save";
  share.id = "saveCopy";
  tools.append(find, toggle);
  if (!settings.preview) tools.append(share);
  const tabs = node("div", "categories");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", keys[group] || tr("Categories", "분류"));
  const choices = [...groups.keys()];
  const categoryText = (v) =>
    v === null ? tr("All", "전체") : v || tr("(empty)", "(빈 값)");
  const chips = [];
  let choose;
  if (group >= 0 && (groups.size > 5 || choices.some((v) => v.length > 18))) {
    const field = node("label", "categorySelect");
    field.append(node("span", "", keys[group]));
    choose = node("select");
    choose.setAttribute("aria-label", keys[group]);
    for (const [i, value] of [null, ...choices].entries())
      choose.add(
        new Option(
          categoryText(value) +
            " · " +
            (value === null ? rows.length : groups.get(value)),
          i,
        ),
      );
    choose.onchange = () => {
      category = choices[choose.selectedIndex - 1] ?? null;
      fromTop();
    };
    field.append(choose);
    tabs.append(field);
  } else if (group >= 0) {
    for (const [i, value] of [null, ...choices].entries()) {
      const chip = node("button");
      chip.type = "button";
      chip.append(
        direction("span", "", categoryText(value)),
        node("small", "", value === null ? rows.length : groups.get(value)),
      );
      chip.onclick = () => {
        category = value;
        fromTop();
      };
      chip.title = keys[group] + " · " + categoryText(value);
      if (i) chip.dataset.shade = String((i - 1) % 5);
      chips.push([chip, value]);
      tabs.append(chip);
    }
  }
  const meta = node("div", "meta");
  const feedback = node("span", "count");
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.tabIndex = -1;
  const sortWrap = node("div", "sort");
  const order = node("select");
  order.setAttribute("aria-label", tr("Sort by", "정렬 기준"));
  order.add(new Option(tr("Original order", "기본 순서"), "-1"));
  keys.forEach((name, i) => order.add(new Option(name, i)));
  order.value = String(sort);
  order.onchange = () => {
    sort = Number(order.value);
    reverse = false;
    fromTop();
  };
  const desc = button(
    "",
    "ArrowDownWideNarrow",
    () => {
      reverse = !reverse;
      fromTop();
    },
    false,
  );
  const view = button(
    "",
    "LayoutGrid",
    () => {
      layout = layout === "list" ? "grid" : "list";
      draw();
    },
    false,
  );
  view.id = "switchLayout";
  sortWrap.append(order, desc, view);
  const reset = button(
    tr("Clear filters", "조건 지우기"),
    "RotateCcw",
    resetAll,
  );
  reset.className = "clear";
  meta.append(feedback, reset, sortWrap);
  const items = node("ul", "items");
  const pages = node("nav", "pages");
  pages.setAttribute("aria-label", tr("Guide pages", "페이지"));
  const range = node("span");
  const back = button(tr("Previous", "이전"), "ChevronLeft", () => step(-1));
  const more = button(tr("Next", "다음"), "ChevronRight", () => step(1));
  pages.append(back, range, more);
  const footer = node("footer");
  footer.append(
    node("b", "", "OMNI"),
    node(
      "span",
      "",
      tr(
        "Picks stay in this tab. Choose My picks to save just those records.",
        "북마크는 이 탭에만 남아요. 고른 항목만 저장하려면 내 목록을 누르세요.",
      ),
    ),
  );
  if (settings.preview)
    footer.lastChild.textContent = tr(
      "Preview · Changes here update the export.",
      "미리보기 · 여기서 고른 결과가 저장돼요.",
    );
  const confirm = node("dialog");
  confirm.setAttribute("aria-labelledby", "confirmHeading");
  const prompt = node("h2");
  prompt.id = "confirmHeading";
  const privacy = node(
    "p",
    "",
    tr(
      "Anyone with the file can read every record in the copy. Bookmarks and search terms stay in this tab.",
      "파일을 받은 누구나 포함된 항목 전체를 볼 수 있어요. 북마크 표시와 검색어는 이 탭에만 남아요.",
    ),
  );
  const options = node("div", "options");
  const copyView = node("input"),
    copyPicks = node("input");
  for (const r of [copyView, copyPicks]) {
    r.type = "radio";
    r.name = "copyScope";
  }
  const first = node("label"),
    other = node("label"),
    viewText = node("span"),
    pickText = node("span");
  first.append(copyView, viewText);
  other.append(copyPicks, pickText);
  options.append(first, other);
  const actions = node("div", "controls");
  const cancel = button(tr("Cancel", "취소"), "X", () => confirm.close());
  const save = button(tr("Save HTML", "HTML 저장"), "FileDown", () => {
    const link = node("a");
    const records = copyPicks.checked
      ? filter({ query: "", sort, reverse, picks })
      : visible;
    link.href = URL.createObjectURL(file({ ...data, layout }, records));
    link.download = "OMNI-Guide.html";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    confirm.close();
  });
  save.className = "save";
  actions.append(cancel, save);
  confirm.append(prompt, options, privacy, actions);
  function confirmCopy() {
    if (!visible.length) return;
    const choice = picks.size && (!only || visible.length !== picks.size);
    options.hidden = !choice;
    copyPicks.checked = !!choice && !query.trim() && category === null;
    copyView.checked = !copyPicks.checked;
    viewText.textContent =
      tr("This view, all pages · ", "검색 결과 전체 · ") +
      visible.length.toLocaleString();
    pickText.textContent =
      tr("All my picks in the guide · ", "가이드의 모든 북마크 · ") +
      picks.size.toLocaleString();
    prompt.textContent = choice
      ? tr("What goes in the copy?", "어떤 항목을 저장할까요?")
      : tr(
          "Save " +
            visible.length.toLocaleString() +
            " of " +
            rows.length.toLocaleString() +
            " records?",
          rows.length.toLocaleString() +
            "개 중 " +
            visible.length.toLocaleString() +
            "개를 저장할까요?",
        );
    confirm.showModal();
  }
  const colors = new Map(choices.map((v, i) => [v, String(i % 5)]));
  function resetAll() {
    category = null;
    query = text.value = "";
    only = false;
    fromTop();
    text.focus();
  }
  function step(dir) {
    offset += limit * dir;
    draw();
    feedback.focus({ preventScroll: true });
    meta.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function fromTop() {
    offset = 0;
    draw();
  }
  function visibleModel() {
    return {
      count: visible.length,
      layout,
      positions: () => visible.slice(),
      sort,
      reverse,
      theme: book.dataset.theme,
      // Freeze the reviewed row order before the download dialog opens.
      // Never offer picks from outside the author's current preview.
      review() {
        const published = { ...data, layout };
        const all = visible.slice();
        const chosen = all.filter((i) => picks.has(i));
        const capture = (indices) => ({
          count: indices.length,
          download: () => file(published, indices),
        });
        return {
          all: capture(all),
          chosen:
            chosen.length && chosen.length !== all.length
              ? capture(chosen)
              : null,
        };
      },
    };
  }
  function card(i) {
    const row = rows[i],
      title = row[heading] || tr("Untitled", "제목 없음");
    const item = node("li", "record");
    const main = node("div", "copy");
    const leadIn = node("div", "lead");
    if (lead >= 0) {
      const l = direction("span", "", row[lead] || "—");
      l.title = keys[lead];
      leadIn.append(l);
    }
    const pin = button(
      "",
      "Bookmark",
      () => {
        if (picks.has(i)) picks.delete(i);
        else picks.add(i);
        settings.onPick?.(i, picks.has(i));
        const position = [...items.children].indexOf(item);
        draw();
        const current =
          items.children[
            Math.min(position, items.children.length - 1)
          ]?.querySelector(".pick");
        (current || toggle).focus({ preventScroll: true });
      },
      false,
    );
    pin.className = "pick";
    pin.setAttribute("aria-pressed", String(picks.has(i)));
    pin.setAttribute(
      "aria-label",
      tr("Bookmark", "목록에 담기") + " · " + title,
    );
    pin.title = picks.has(i)
      ? tr("Remove from my picks", "내 목록에서 빼기")
      : tr("Add to my picks", "내 목록에 담기");
    const caption = node("div", "caption");
    const topic = direction("h2", "", title);
    topic.title = keys[heading];
    caption.append(topic);
    if (group >= 0) {
      const tag = direction("span", "tag", categoryText(row[group]));
      tag.title = keys[group];
      tag.dataset.shade = colors.get(row[group]);
      caption.append(tag);
    }
    main.append(caption);
    const details = node("dl");
    for (const [slot, key] of keys.entries()) {
      if ([lead, heading, group].includes(slot)) continue;
      const pair = node("div");
      pair.append(
        direction("dt", "", key),
        direction("dd", "", row[slot] || "—"),
      );
      details.append(pair);
    }
    if (details.childElementCount) main.append(details);
    if (lead >= 0) item.append(leadIn);
    item.append(main, pin);
    return item;
  }
  function draw() {
    visible = filter({
      query,
      category,
      sort,
      reverse,
      picks: only ? picks : null,
    });
    const count = visible.length;
    offset = Math.min(
      Math.max(0, offset),
      Math.max(0, Math.floor((count - 1) / limit) * limit),
    );
    clear.hidden = !query;
    desc.setAttribute("aria-pressed", String(reverse));
    desc.replaceChildren(icon(reverse ? "ArrowUp" : "ArrowDown"));
    desc.title = tr("Reverse order", "순서 뒤집기");
    desc.setAttribute("aria-label", desc.title);
    view.replaceChildren(icon(layout === "list" ? "LayoutGrid" : "List"));
    view.title =
      layout === "list"
        ? tr("Show cards", "카드로 보기")
        : tr("Show list", "목록으로 보기");
    view.setAttribute("aria-label", view.title);
    saved.textContent = picks.size.toLocaleString();
    toggle.setAttribute("aria-pressed", String(only));
    share.disabled = !count;
    for (const [button, key] of chips)
      button.setAttribute("aria-pressed", String(key === category));
    if (choose) choose.selectedIndex = choices.indexOf(category) + 1;
    const filters = only || category != null || !!query.trim();
    feedback.textContent = filters
      ? tr(
          count.toLocaleString() + " of " + rows.length.toLocaleString(),
          rows.length.toLocaleString() +
            "개 중 " +
            count.toLocaleString() +
            "개",
        )
      : tr(
          count.toLocaleString() + (count === 1 ? " record" : " records"),
          "전체 " + count.toLocaleString() + "개",
        );
    reset.hidden = !filters;
    items.className = "items " + layout;
    items.classList.toggle("hasLead", lead >= 0);
    const last = Math.min(offset + limit, count);
    const list = visible.slice(offset, last).map(card);
    if (!count) {
      const empty = node("li", "empty");
      empty.append(
        icon(only && !picks.size ? "Bookmark" : "Search"),
        node(
          "b",
          "",
          only && !picks.size
            ? tr("Your picks are empty.", "내 목록이 비어 있어요.")
            : tr("No matching records.", "조건에 맞는 항목이 없어요."),
        ),
        node(
          "p",
          "",
          only && !picks.size
            ? tr(
                "Use the bookmark on a record to keep it here.",
                "각 항목의 북마크를 눌러 여기에 모으세요.",
              )
            : tr(
                "Try fewer words or clear a filter.",
                "검색어를 줄이거나 조건을 지워 보세요.",
              ),
        ),
        button(tr("Show everything", "전체 보기"), "List", resetAll),
      );
      list.push(empty);
    }
    items.replaceChildren(...list);
    pages.hidden = count <= limit;
    back.disabled = !offset;
    more.disabled = last >= count;
    range.textContent =
      (offset + 1).toLocaleString() +
      "–" +
      last.toLocaleString() +
      " / " +
      count.toLocaleString();
    settings.onChange?.(visibleModel());
  }
  wrap.append(head, tools);
  if (group !== -1) wrap.append(tabs);
  wrap.append(meta, items, pages, footer);
  book.append(wrap, confirm);
  const style = node("style", "", __READER_STYLE__);
  root.replaceChildren(style, book);
  draw();
  return {
    current: visibleModel,
    describe(next) {
      data.title = next.title;
      data.summary = next.summary;
      data.tone = next.tone;
      title.textContent = next.title;
      intro.textContent = next.summary;
      intro.hidden = !next.summary;
      if (!intro.parentElement) head.append(intro);
      book.dataset.color = data.tone;
    },
  };
}
const host = $("omniReader");
if (host) mount(host, JSON.parse($("guidePayload").textContent));
else globalThis.OMNIReader = Object.freeze({ mount });
