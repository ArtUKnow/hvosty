// An overlay keeps Telegram changes separate from MAI and the user's saved lessons.
let effectiveLessons = [],
  changeNotes = new Map();
function subjectKey(value) {
  const name = value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^а-яa-z0-9]+/g, " ")
    .trim();
  return /^(матан(ализ|у|а|е)?|мат анализ)$/.test(name)
    ? "математический анализ"
    : name;
}
function lessonMinutes(value) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
function identifyLesson(rows, facts) {
  const dayRows = rows.filter((l) => l.date === facts.date && !l.cancelled);
  const starts = [...new Set(dayRows.map((l) => l.time))].sort();
  return dayRows.filter(
    (l) =>
      (!facts.subject || subjectKey(l.subject) === subjectKey(facts.subject)) &&
      (!facts.time || l.time === facts.time) &&
      (!facts.number || l.time === starts[Number(facts.number) - 1]),
  );
}
function applyNotice(rows, news) {
  const f = news.facts;
  if (!f || f.action === "none") return;
  if (news.ignored) return { text: "Изменение отменено у тебя." };
  if (f.action === "review")
    return { text: "Неясно, что изменилось. Сверься с чатом." };
  if (f.action === "error")
    return { text: "Не удалось разобрать сообщение. Проверь расписание." };
  if (!["room", "move", "cancel"].includes(f.action) || !f.date) return;
  const found = identifyLesson(rows, f);
  if (!found.length)
    return { text: "В расписании нет точного совпадения.", date: f.date };
  if (found.length !== 1)
    return {
      text: "Подходит несколько пар. Проверь расписание.",
      date: f.date,
    };
  const old = found[0],
    updated = { ...old };
  if (f.action === "cancel") updated.cancelled = true;
  if (f.action === "move") {
    updated.date = f.new_date || old.date;
    updated.time = f.new_time || old.time;
    const end =
      lessonMinutes(updated.time) +
      lessonMinutes(old.end) -
      lessonMinutes(old.time);
    updated.end = f.end || pad(Math.floor(end / 60)) + ":" + pad(end % 60);
    if (
      updated.end <= updated.time ||
      updated.end > "23:59" ||
      rows.some(
        (l) =>
          l !== old &&
          !l.cancelled &&
          l.date === updated.date &&
          l.time < updated.end &&
          l.end > updated.time,
      )
    )
      return {
        text: "На это время уже стоит пара или не подходит время окончания. Перенос не применён.",
        date: updated.date,
      };
  }
  if (f.room && !updated.cancelled) updated.room = f.room;
  if (
    !updated.cancelled &&
    old.time === updated.time &&
    old.date === updated.date &&
    old.room === updated.room &&
    old.end === updated.end
  )
    return { text: "Расписание уже совпадает.", date: old.date };
  const clock = (l) => l.time + "–" + l.end;
  const stamp = (l) => when(l.date) + " · " + clock(l);
  const detail = updated.cancelled
    ? stamp(old) + " · отменена"
    : (updated.date !== old.date ||
      updated.time !== old.time ||
      updated.end !== old.end
        ? stamp(old) +
          " → " +
          (old.date === updated.date ? clock(updated) : stamp(updated))
        : stamp(updated)) +
      (old.room !== updated.room
        ? " · " + old.room + " → " + updated.room
        : "");
  if (f.action === "move") updated.change = "move";
  updated.noticeId = news.id;
  rows[rows.indexOf(old)] = updated;
  return {
    text: old.subject + " · " + detail,
    date: updated.date,
    applied: true,
  };
}
let originalLessons;
function calendarLessons() {
  if (originalLessons !== data.lessons) syncChanges();
  return effectiveLessons;
}
function syncChanges() {
  originalLessons = data.lessons;
  const rows = data.lessons.slice();
  changeNotes = new Map();
  for (const item of [...(bulletin.items || [])].reverse()) {
    const note = applyNotice(rows, item);
    if (note) changeNotes.set(item.id, note);
  }
  const previous = [];
  for (const [i, lesson] of rows.entries()) {
    const old = data.lessons[i];
    if (
      lesson.change === "move" &&
      !lesson.cancelled &&
      (lesson.date !== old.date ||
        lesson.time !== old.time ||
        lesson.end !== old.end)
    ) {
      previous.push({ ...old, id: "original-" + old.id, replaced: true });
    }
  }
  effectiveLessons = rows.concat(previous);
}
function changeInfo(id, full = false, showDay = true) {
  const note = changeNotes.get(id);
  if (!note) return "";
  const buttons = full
    ? `<div class="change-actions">
    ${note.date && showDay ? `<button class="link" data-news-day="${esc(note.date)}">Показать день</button>` : ""}
    ${note.applied ? `<button class="link" data-undo-news="${id}">${icon("Undo2", 16)}Отменить изменение</button>` : ""}
    </div>`
    : "";
  return `<span class="change-note">${note.applied ? "В твоём расписании · " : ""}${esc(note.text)}</span>${buttons}`;
}
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-undo-news]");
  if (!button || localMode) return;
  const id = Number(button.dataset.undoNews),
    current = account;
  const item = bulletin.items?.find((i) => i.id === id);
  if (!item) return;
  button.disabled = true;
  try {
    await requestApi("news/undo", { uid: account.uid, id });
    if (account !== current) return;
    item.ignored = true;
    const wasList = dialog.open && dialog.querySelector(".news-list");
    const scroll = dialog.scrollTop;
    if (!wasList) {
      day = item.facts.date;
      weekView = false;
      dialog.close();
    }
    render();
    if (wasList) {
      await newsList();
      dialog.scrollTop = scroll;
    } else toast("Вернул расписание без этой правки");
  } catch (e) {
    button.disabled = false;
    const status = document.createElement("small");
    status.setAttribute("role", "alert");
    status.textContent = e.message;
    button.after(status);
  }
});
