const $ = (s) => document.querySelector(s),
  dialog = $("dialog");
const icon = (n, s = 20) =>
  '<svg class="icon" width="' +
  s +
  '" height="' +
  s +
  '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#i' +
  n +
  '"/></svg>';
const esc = (v) =>
  String(v ?? "").replace(
    /[<>"'&]/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "&": "&amp;" })[
        c
      ],
  );
const pad = (x) => String(x).padStart(2, "0");
function key(d = new Date()) {
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
}
function shift(n, k = key()) {
  const d = new Date(k + "T12:00");
  d.setDate(d.getDate() + n);
  return key(d);
}
function fmt(k, options = { day: "numeric", month: "long" }) {
  return new Date(k + "T12:00").toLocaleDateString("ru-RU", options);
}
const when = (k) =>
  k === key()
    ? "Сегодня"
    : k === shift(1)
      ? "Завтра"
      : k === shift(-1)
        ? "Вчера"
        : fmt(k, {
            day: "numeric",
            month: "short",
            ...(k.slice(0, 4) !== key().slice(0, 4) ? { year: "numeric" } : {}),
          });
const id = () =>
  crypto.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const subjects = [
  "Базы данных",
  "Математический анализ",
  "Дизайн интерфейсов",
  "Английский язык",
  "Программирование",
  "Физика",
  "История",
];
const symbols = [
  "Database",
  "Calculator",
  "Palette",
  "Languages",
  "CodeXml",
  "Shapes",
  "BookOpen",
];
function blankPlanner() {
  return { tasks: [], lessons: [], pet: "cat", sound: false, opened: ["nerd"] };
}
const storage = "hvosty-v1";
let data,
  storageError = false;
let tab = "home",
  filter = "todo",
  day = key(),
  weekView = false,
  timer,
  currentMeme,
  taskFeedback,
  actor;
const tabs = {
  home: ["House", "Главная"],
  tasks: ["ListTodo", "Задачи"],
  utilities: ["Sparkles", "Полезности"],
  stats: ["ChartNoAxesColumn", "Итоги"],
  memes: ["Images", "Ачивки"],
};
const art = {
  nerd: [
    "Так это на сегодня?!",
    "Открыть главную задачу",
    "Я, когда узнал, что «на следующей паре» — это сегодня",
  ],
  panic: [
    "Да ты шуешь",
    "Дважды перенести одну задачу",
    "Когда я вчера проверял, до сдачи была ещё неделя.",
  ],
  six: [
    "СИКС СЕВЕН",
    "Сдать 6 задач из 7",
    "Когда сдал 6 из 7 и дальше уже жалко портить цифры",
  ],
  cool: [
    "Зачётный Кекс",
    "Отметить работу сданной",
    "Диплом ещё не выдали, а походка уже есть",
  ],
  tiger: [
    "Вот такие дела, собачка",
    "Посмотреть итоги недели",
    "Вот такие дела, собачка",
  ],
  peng: [
    "На первую пару",
    "Открыть первую пару дня",
    "Я иду на первую пару, а вся группа со мной. Мысленно.",
  ],
  cry: [
    "Можно. А зачем?",
    "Перенести срок задачи",
    "Можно было начать месяц назад. А зачем?",
  ],
  rest: [
    "Хвостов нет",
    "Сдать все работы",
    "Пока никто ничего не задал, я сплю.",
  ],
};
const pending = () =>
  data.tasks
    .filter((t) => !t.done)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const finished = () =>
  data.tasks.filter((t) => t.done).sort((a, b) => b.done.localeCompare(a.done));
const mins = (t) => (new Date(t.date + "T" + t.time) - Date.now()) / 60000;
const task = (i) => data.tasks.find((t) => t.id === i);
const btn = (a, ic, label, cl = "ib") =>
  '<button class="' +
  cl +
  '" data-a="' +
  a +
  '" aria-label="' +
  esc(label) +
  '" title="' +
  esc(label) +
  '">' +
  icon(ic) +
  "</button>";
const close = () => btn("close", "X", "Закрыть", "ib cross");
const heading = (name, action = "") =>
  '<div class="line"><h2>' + name + "</h2>" + action + "</div>";
const logo =
  '<svg width="44" height="42" viewBox="0 0 52 48" aria-hidden="true"><path fill="currentColor" d="M5 21 5 5Q5 1 9 3L21 10Q26 9 31 10L43 3Q47 1 47 5L47 21C55 40 38 46 26 46S-3 40 5 21"/><g fill="white"><ellipse cx="17.5" cy="24" rx="3" ry="5"/><ellipse cx="34.5" cy="24" rx="3" ry="5"/></g><path d="M22 32q4 5 8 0" fill="none" stroke="white" stroke-width="2.7" stroke-linecap="round"/></svg>';
function header() {
  $("header").innerHTML =
    '<div class="wrap"><div class="logo">' +
    logo +
    'хвосты</div><nav aria-label="Разделы">' +
    Object.entries(tabs)
      .map(
        ([k, [ic, name]]) =>
          '<button data-a="nav:' +
          k +
          '" ' +
          (tab === k ? 'aria-current="page"' : "") +
          ">" +
          navDrawing(k) +
          '<span class="nav-label">' +
          name +
          "</span></button>",
      )
      .join("") +
    '</nav><div class="tools">' +
    (localMode
      ? btn("settings", "Settings", "Настройки", "ib guest-settings") +
        (hosted
          ? '<button class="sign-in" data-cloud="enter">Войти' +
            icon("LogIn", 18) +
            "</button>"
          : "")
      : '<button class="profile-button" data-a="settings" title="Профиль и настройки" aria-label="Профиль и настройки"><span class="avatar"><img src="' +
        images.cool +
        '" alt=""></span>' +
        icon("Settings", 19) +
        "</button>") +
    "</div></div>";
}
function sy(s) {
  const pos = subjects.indexOf(s);
  const i =
    pos >= 0
      ? pos
      : Array.from(s).reduce((a, c) => a + c.codePointAt(0), 0) %
        symbols.length;
  return '<span class="subject s' + i + '">' + sticker(i) + "</span>";
}
function row(t) {
  const urgent = !t.done && (t.date === key() || mins(t) < 0);
  return `<div class="row ${t.done ? "done" : ""}"><button data-a="detail:${t.id}" class="task">${sy(t.subject)}<span class="tname"><b>${esc(t.title)}</b><small>${esc(t.subject)}</small></span><span class="due ${urgent ? "hot" : ""}">${icon(t.done ? "CheckCheck" : urgent ? "Flame" : "Clock3", 16)}${t.done ? "Сдано" : (mins(t) < 0 ? "Просрочено · " : "") + when(t.date) + ", " + t.time}</span></button><button class="tick" aria-label="${t.done ? "Вернуть в работу" : "Отметить сданной"} — ${esc(t.title)}" data-a="done:${t.id}"><i>${icon("Check", 16)}</i></button></div>`;
}
const newTaskButton =
  '<button class="primary new-task" data-a="add">' +
  icon("Plus", 20) +
  "Новая задача</button>";
function homeTasks() {
  const tasks = pending();
  // Keep the next upcoming deadline visible even if there is a backlog.
  const next = tasks.find((t) => mins(t) >= 0);
  return next ? [next, ...tasks.filter((t) => t !== next)] : tasks;
}
function taskRows() {
  const tasks = homeTasks();
  const content = tasks.length
    ? tasks.slice(0, 4).map(row).join("")
    : '<div class="tasks-clear">' +
      icon("CheckCheck", 22) +
      "Все задачи сданы</div>";
  const urgent = tasks.some((task) => task.date === key());
  const banner = urgent && allNews()[0]?.kind !== "due" ? keksBanner("fire") : "";
  return `<div class="task-rows">${banner}${content}
    ${tasks.length > 4 ? '<button class="link more-tasks" data-a="nav:tasks">Все задачи (' + tasks.length + ") " + icon("ChevronRight", 16) + "</button>" : ""}
    </div>`;
}
function taskHint() {
  return `<div class="task-hint">
      <div>
        <strong>Что задали?</strong>
        <p>${data.lessons.length ? "Открой пару, и я сам подставлю предмет." : hosted ? "Запиши название, а детали добавишь позже." : "Запиши, что сдавать и к какому сроку."}</p>
      </div>
      <div class="start-cat" aria-hidden="true">
        <svg viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.3">
          <path d="M27 21l-5-14M19 27L6 18M15 35 5 34"/>
        </svg>
        <img src="${images.nerd}" alt="">
      </div>
    </div>`;
}
function taskPanel() {
  return `<section class="card start-tasks ${data.tasks.length ? "active-tasks" : ""}">
    <h2>${navDrawing("tasks")}Задачи</h2>
    ${data.tasks.length ? taskRows() : taskHint()}
    ${newTaskButton}
  </section>`;
}
function newsPanel(view) {
  const { news } = timetable;
  if (!news.length) return "";
  const previous = $(".news")?.dataset;
  const group = account?.group || "";
  view ??= previous?.group === group ? previous.view : "preview";
  const hidden = view === "hidden";
  const expanded = view === "expanded" && news.length > 1;
  const toggle = `data-a="toggle-news:${expanded ? "preview" : "expanded"}"
    aria-expanded="${expanded}" aria-controls="news-list"`;
  const title = navDrawing("news") + "Новости";
  const visibility = hidden ? "Показать новости" : "Скрыть новости";
  const toggleLabel = expanded ? "Свернуть новости" : `Развернуть новости (${news.length})`;
  const scenes = new Set();
  const items = news
    .map(
      (item, i) => {
        const scene = item.scene || newsScene(item.kind);
        const banner = !scenes.has(scene) && i < 6 ? keksBanner(scene, item) : "";
        scenes.add(scene);
        const live = item.source;
        const jump = item.rowId || item.dayLink;
        const action = jump ? `data-a="news:${i}" title="Открыть в расписании"` : 'data-news="list"';
        return `<li${i && !expanded ? " inert" : ""}>
        <button class="news-card ${item.kind}${live ? " news-row" : ""}" ${action}>
          ${banner}
          <span class="news-meta">
            <span class="news-kind">${navDrawing(item.kind)}<strong>${esc(item.label)}</strong></span>
            <time datetime="${esc(item.date)}">${when(item.date)}</time>
          </span>
          <b>${esc(item.subject)}</b>
          <small>${esc(item.text)}</small>
          ${live ? `<span class="news-source">${item.fresh ? '<span class="fresh" aria-label="Новое"></span>' : ""}${esc(live)}</span>` : ""}
        </button>
      </li>`;
      },
    )
    .join("");
  return `<aside class="news card" aria-labelledby="news-title" data-group="${esc(group)}" data-view="${view}">
    <div class="line">
      <h2 id="news-title">${!hidden && news.length > 1 ? `<button ${toggle}>${title}</button>` : title}</h2>
      <button class="news-visibility" data-a="toggle-news:${hidden ? "preview" : "hidden"}"
        aria-label="${visibility}" title="${visibility}" aria-expanded="${!hidden}" aria-controls="news-body">
        ${icon(hidden ? "ChevronRight" : "X", 18)}
      </button>
    </div>
    <div id="news-body"${hidden ? " hidden" : ""}>
      <ol id="news-list">${items}</ol>
      ${news.some((item) => item.source) ? `<button class="link news-more" data-news="list">Все новости ${icon("ArrowRight", 16)}</button>` : ""}
      ${newsStatus()}
      ${news.length > 1 ? `<button class="news-toggle" ${toggle} aria-label="${toggleLabel}" title="${toggleLabel}">
        <svg width="36" height="12" viewBox="0 0 36 12" aria-hidden="true">
          <path d="M2 2l16 8 16-8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>` : ""}
    </div>
  </aside>`;
}
function list() {
  const items =
    filter === "done"
      ? finished()
      : filter === "late"
        ? pending().filter((t) => mins(t) < 0)
        : pending();
  return (
    '<section class="tasks card">' +
    heading(
      navDrawing("tasks") +
        'Задачи <span class="count">' +
        items.length +
        "</span>",
      newTaskButton,
    ) +
    '<div class="filters">' +
    [
      ["todo", "В работе"],
      ["late", "Просрочены"],
      ["done", "Сданы"],
    ]
      .map(
        ([k, n]) =>
          '<button class="' +
          (filter === k ? "selected" : "") +
          '" aria-pressed="' +
          (filter === k) +
          '" data-a="filter:' +
          k +
          '">' +
          n +
          "</button>",
      )
      .join("") +
    "</div>" +
    (items.map(row).join("") || emptyTasks()) +
    "</section>"
  );
}
const weekStart = (k) => shift(-((new Date(k + "T12:00").getDay() + 6) % 7), k);
const scheduleRows = () => account?.group ? timetable.lessons : calendarLessons();
const daily = (k) =>
  scheduleRows()
    .filter((l) => l.date === k && activeLesson(l))
    .sort(byStart);
const needsGroup = () => hosted && !account?.group && !data.lessons.length;
function weekStrip(date, showFreeDays) {
  const today = key(),
    start = weekStart(date);
  const dates = new Set(
    scheduleRows()
      .filter(activeLesson)
      .map((l) => l.date),
  );
  return (
    '<div class="week-strip">' +
    btn("week:-7", "ChevronLeft", "Неделей раньше", "week-arrow") +
    '<div class="days">' +
    ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
      .map((label, i) => {
        const k = shift(i, start);
        const planned = dates.has(k);
        const free = showFreeDays && !planned;
        const current = k === today;
        const selected = !weekView && k === date;
        const hint = planned ? ", есть пары" : free ? ", без пар" : "";
        return `<button data-a="${weekView ? "scroll-day" : "day"}:${k}" aria-label="${fmt(k)}${hint}"
      ${current ? 'aria-current="date"' : ""} ${weekView ? `aria-controls="week-${k}"` : `aria-pressed="${selected}"`}
      class="${current ? "today" : ""} ${selected ? "chosen" : ""}"><span${free ? ' class="free-day"' : ""}>${label}</span><b>${Number(k.slice(-2))}</b></button>`;
      })
      .join("") +
    "</div>" +
    btn("week:7", "ChevronRight", "Неделей позже", "week-arrow") +
    "</div>"
  );
}
function weekLabel(date) {
  const start = weekStart(date);
  const label = (k) => k.slice(8) + "." + k.slice(5, 7);
  return label(start) + " – " + label(shift(6, start));
}
function monthLabel(date) {
  const start = weekStart(date),
    end = shift(6, start);
  const split = start.slice(5, 7) !== end.slice(5, 7);
  const month = (k) => fmt(k, { month: split ? "short" : "long" });
  const label = split ? month(start) + " – " + month(end) : month(start);
  return label[0].toUpperCase() + label.slice(1);
}
function dateControls(date) {
  const back = date !== key() || weekView;
  return `<div class="date-controls">
    <button class="jump" data-a="jump" aria-label="Выбрать дату, неделя ${weekLabel(date)}" title="Выбрать дату">${monthLabel(date)}</button>
    ${back ? `<button class="back-today" data-a="today" title="Вернуться к сегодняшней дате">${icon("Undo2", 17)}<span>Сегодня</span></button>` : ""}
  </div>`;
}
function periodSwitch() {
  return `<div class="period" role="group" aria-label="Период расписания">
      <button data-a="period:day" aria-pressed="${!weekView}">День</button>
      <button data-a="period:week" aria-pressed="${weekView}">Неделя</button>
    </div>`;
}
// A short excerpt of the MAI bell schedule, never stored as lessons.
const maiSlots = [
  ["09:00", "10:30"],
  ["10:45", "12:15"],
  ["13:00", "14:30"],
];
function lessonTime(start, end) {
  return `<span class="time"><b>${esc(start)}</b><span class="time-separator">–</span><small>${esc(end)}</small></span>`;
}
const slotHead =
  '<div class="slot-head"><span>Время</span><span>Предмет</span><span>Ауд.</span></div>';
function blankAgenda() {
  return `<div class="blank-agenda" aria-hidden="true">
    ${slotHead}
    ${maiSlots.map(([start, end]) => `<div class="slot">${lessonTime(start, end)}<span>—</span><span>—</span></div>`).join("")}
  </div>`;
}
// Normalize both the MAI feed and older personal entries without rewriting stored data.
function lessonKind(type) {
  return (type || "Занятие")
    .split(",")
    .map((value) => {
      const name = value.trim();
      if (/^(лк|лекци[яи])$/i.test(name)) return "ЛК";
      if (
        /^(пз|семинары?|практика|практическое занятие|практические занятия)$/i.test(
          name,
        )
      )
        return "ПЗ";
      if (/^(лр|лабораторная( работа)?|лабораторные( работы)?)$/i.test(name))
        return "ЛР";
      return name;
    })
    .join(", ");
}
function lessonRow(l) {
  const active = activeLesson(l);
  const now = pad(new Date().getHours()) + ":" + pad(new Date().getMinutes());
  const live = active && l.date === key() && l.time <= now && now < l.end;
  const tag = active ? "button" : "div";
  const attrs = active ? `data-a="pair:${esc(l.id)}"` : 'tabindex="-1"';
  const state = active
    ? live
      ? "live"
      : ""
    : l.cancelled
      ? "inactive cancelled"
      : "inactive previous";
  const kind = `<span class="lesson-kind">${esc(lessonKind(l.type))}</span>`;
  return `<${tag} class="slot lesson ${state}" id="slot-${esc(l.id)}" ${attrs} ${live ? 'aria-current="time"' : ""}>
    ${lessonTime(l.time, l.end)}
    <span class="lesson-info">
      <span class="lesson-name"><b>${esc(l.subject)}</b>${kind}</span>
      ${l.change === "move" ? '<span class="moved-icon" role="img" aria-label="Новое время занятия" title="Новое время занятия">' + navDrawing("move") + "</span>" : ""}
      ${l.teacher ? `<small class="lesson-teacher">${esc(l.teacher)}</small>` : ""}
      ${l.cancelled ? '<span class="lesson-status">Отменено</span>' : ""}
      ${l.noticeId ? '<small class="from-chat">Изменено · из чата</small>' : ""}
    </span>
    <span class="room">${esc(l.room || "—")}</span>
  </${tag}>`;
}
function pairList(date) {
  const lessons = scheduleRows()
    .filter((l) => l.date === date)
    .sort(byStart);
  const rows = lessons.length ? slotHead + lessons.map(lessonRow).join("") : "";
  if (weekView) {
    const label = fmt(date, { weekday: "long", day: "numeric", month: "long" });
    return `<section class="week-day" id="week-${date}"><div class="day-heading">
      <button data-a="day:${date}">${label}${icon("ChevronRight", 16)}</button>
      ${!lessons.some(activeLesson) && !account?.warning ? "<small>Пар нет</small>" : ""}
    </div>${rows}</section>`;
  }
  return (
    rows ||
    (account?.warning
      ? ""
      : '<div class="empty">' + icon("Coffee", 26) + "<b>Пар нет</b></div>")
  );
}
function scheduleDates() {
  return weekView
    ? Array.from({ length: 7 }, (_, i) => shift(i, weekStart(day)))
    : [day];
}
function editSchedule() {
  const personal = scheduleDates()
    .flatMap(daily)
    .filter((l) => !l.mai);
  const group =
    hosted
      ? `<button class="account-row" data-cloud="pick">${icon("GraduationCap")}<span>${account?.group ? "Сменить группу<small>" + esc(account.group) + "</small>" : "Выбрать группу МАИ"}</span>${icon("ChevronRight", 18)}</button>`
      : "";
  const rows = personal
    .map(
      (l) => `<div class="own-lesson">
    <span><b>${esc(l.subject)}</b><small>${weekView ? fmt(l.date) + " · " : ""}${l.time} · ${esc(lessonKind(l.type))} · ${esc(l.room)}</small></span>
    ${btn("editpair:" + l.id, "Pencil", "Изменить пару «" + l.subject + "»")}
    ${btn("droppair:" + l.id, "Trash2", "Удалить пару «" + l.subject + "»")}
  </div>`,
    )
    .join("");
  show(`<h2>Редактировать расписание</h2><div class="schedule-editor">
    ${group}
    <button class="account-row" data-a="newpair">${icon("Plus")}Добавить пару${icon("ChevronRight", 18)}</button>
    ${rows ? "<h3>Личные пары · " + (weekView ? weekLabel(day) : fmt(day)) + "</h3>" + rows : ""}
  </div>`);
}
function schedule() {
  const blank = !account?.group && !data.lessons.length;
  const dates = scheduleDates();
  const action = needsGroup()
    ? `<button class="primary group-link" data-cloud="pick">${icon("GraduationCap", 20)}Выбрать группу</button>`
    : blank
      ? `<button class="primary add-pair" data-a="newpair">${icon("Plus", 18)}Добавить пару</button>`
      : `<div class="schedule-actions">
          ${account?.group ? groupSwitch() : ""}
          <button class="edit-schedule" data-a="edit-schedule" aria-label="Редактировать расписание">${icon("Pencil", 17)}<span>Редактировать<span class="edit-object"> расписание</span></span></button>
        </div>`;
  const content = blank
    ? blankAgenda()
    : `<div class="pairs">${dates.map(pairList).join("")}</div>`;
  let nearLink = "";
  if (!blank && !scheduleRows().some((l) => dates.includes(l.date))) {
    const days = scheduleRows()
      .filter(activeLesson)
      .map((l) => l.date)
      .sort();
    const near = days.find((k) => k >= day) || days.at(-1);
    if (near && weekStart(near) !== weekStart(day))
      nearLink = `<button class="link near" data-a="day:${near}">${near > day ? "Следующая пара" : "Прошлая пара"} · ${fmt(near)}</button>`;
  }
  return `<section class="card plan ${blank ? "start-plan" : ""}" aria-label="Расписание">
    ${heading(navDrawing("plan") + "Расписание", dateControls(day) + (blank ? "" : periodSwitch()))}
    ${account?.warning ? '<small role="alert">' + esc(account.warning) + "</small>" : ""}
    ${weekStrip(day, !blank && !account?.warning)}
    ${content}${nearLink}
    ${action}
  </section>`;
}
function taskReactionCard() {
  if (!taskFeedback || !data.tasks.includes(taskFeedback.task)) return "";
  const { task, k, caption } = taskFeedback;
  return `<section class="task-reaction card" aria-labelledby="task-reaction-title">
    ${btn("dismiss-reaction", "X", "Закрыть реакцию Кекса", "ib cross")}
    ${memePhoto(k)}
    <div class="task-reaction-body">
      <h2 id="task-reaction-title">${art[k][0]}</h2>
      <p>${esc(caption)}</p>
      ${task.done ? `<button class="link" data-a="done:${esc(task.id)}">${icon("Undo2", 17)}Вернуть в работу</button>` : ""}
    </div>
  </section>`;
}
function progress() {
  const done = finished().length,
    n = data.tasks.length;
  if (!n)
    return (
      '<section class="progress no-tasks"><div class="line"><b>Мой прогресс</b>' +
      '</div><small>Отметь работу сданной, и Кекс оставит здесь след.</small><img alt="" src="' +
      images.cool +
      '"></section>'
    );
  // One paw for each task in short lists. Longer lists use a proportional line.
  const trail =
    n <= 8
      ? '<div class="prints">' +
        Array.from({ length: n }, (_, i) => paw(i < done, 23)).join("") +
        "</div>"
      : `<svg class="long-trail" aria-hidden="true" viewBox="0 0 202 26" fill="none" stroke-width="7" stroke-linecap="round"><path d="M5 15Q40 3 82 14T197 11" stroke="#d3ddeb"/>${done ? '<path d="M5 15Q40 3 82 14T197 11" stroke="currentColor" pathLength="100" stroke-dasharray="' + (100 * done) / n + ' 100"/>' : ""}</svg>`;
  return `<section class="progress"><div class="line"><b>Мой прогресс</b></div><div class="numbers">${done} <span>из ${n} сдано</span></div><div class="task-trail" role="progressbar" aria-label="Сдано задач" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${done}">${trail}</div><button class="progress-cat" data-a="pet:cool" aria-label="Погладить Кекса"><img src="${images.cool}" alt=""></button></section>` + taskReactionCard();
}
function collection() {
  return (
    '<section class="collection">' +
    heading('Ачивки <span class="count">' + data.opened.length + " из 8</span>") +
    '<div class="filters shelf"><button class="selected" aria-pressed="true" data-shelf="all">Все</button><button aria-pressed="false" data-shelf="open">Открытые</button><button aria-pressed="false" data-shelf="locked">Закрытые</button></div><div class="tiles">' +
    Object.entries(art)
      .map(([k, [name, hint]]) => {
        const open = data.opened.includes(k);
        return `<button class="tile card" data-a="meme:${k}"><div class="photo ${k} ${open ? "" : "locked"}"><img src="${images[k]}" alt="">${open ? "" : icon("LockKeyhole", 25)}</div><div><b>${name}</b><small>${open ? "Открыть мем" : hint}</small></div></button>`;
      })
      .join("") +
    '</div><p class="shelf-empty" hidden>Все восемь ачивок уже в коллекции.</p></section>'
  );
}
function numbers() {
  const start = shift(-6);
  const d = finished().filter((t) => t.done >= start && t.done <= key()).length;
  const count = pending().length;
  let caption;
  if (!data.tasks.length) caption = "Я уже подвёл итоги, хотя ещё ничего не начал.";
  else if (!count)
    caption = d
      ? `За неделю сдано ${d}, а хвост остался только у меня.`
      : "Хвостов нет, а я всё равно проверяю.";
  else if (d)
    caption = `За неделю сдано ${d}, а в списке ещё ${count}. Кто туда дописывает?`;
  else caption = `В списке дел — ${count}. Пока работаю над собой.`;
  return { d, count, caption };
}
function quietWeek(count) {
  const tip = count
    ? "Когда сдашь работу, поставь галочку рядом с ней в «Задачах», и она попадёт в итоги."
    : data.tasks.length
      ? "Все работы сданы, но за последние семь дней новых сдач не было."
      : "Добавь первую задачу, а когда сдашь работу, отметь её галочкой. На графике появится день сдачи.";
  return `<div class="quiet-week"><p>${tip}</p>${count ? "" : newTaskButton}</div>`;
}
function statistics() {
  const { d, caption, count } = numbers();
  const totals = Array.from(
    { length: 7 },
    (_, i) => finished().filter((t) => t.done === shift(i - 6)).length,
  );
  const max = Math.max(1, ...totals);
  return `<section class="card stats">${heading("За последние 7 дней")}<p>${fmt(shift(-6))} — ${fmt(key())}</p><div class="results"><strong>${d}</strong> сдано за неделю <span>В работе <b>${count}</b></span></div>${d ? "" : quietWeek(count)}<div class="chart" ${d ? "" : "hidden"}>${Array.from(
    { length: 7 },
    (_, i) => {
      const k = shift(i - 6),
        a = totals[i];
      return (
        "<div><b>" +
        a +
        '</b><i style="height:' +
        (a ? Math.round((a / max) * 78) : 0) +
        'px"></i>' +
        fmt(k, { weekday: "short" }) +
        "</div>"
      );
    },
  ).join("")}</div>${heading("Ачивки")}<div class="badges">${[
    ["cool", "Первая сдача"],
    ["six", "Сикс севен"],
    ["peng", "Ранняя пташка"],
    ["rest", "Без хвостов"],
  ]
    .map(
      ([k, n]) =>
        '<button data-a="meme:' +
        k +
        '">' +
        icon(data.opened.includes(k) ? "Trophy" : "LockKeyhole", 18) +
        "<span>" +
        n +
        "<small>" +
        (data.opened.includes(k) ? "Открыть мем" : art[k][1]) +
        "</small></span>" +
        "</button>",
    )
    .join("")}</div></section><section class="card report">
<h2>Мем недели</h2><img src="${images.tiger}" alt="Тигр делится новостями с собакой в аудитории"><p>${caption}</p><button class="primary" data-a="meme:tiger">Сделать мем ${icon("Share2", 18)}</button></section>`;
}
function homeScreen() {
  return `<div class="grid home-grid">
      <div class="stack agenda">${schedule()}</div>
      <div class="stack home-side">
        ${newsPanel()}
        <div class="stack work">${taskPanel()}${data.tasks.length ? syncInvite() + progress() : ""}</div>
      </div>
    </div>`;
}
function render() {
  if (!data || document.body.classList.contains("signed-out")) return;
  timetable = homeTimetable();
  header();
  $("main").innerHTML =
    (storageError
      ? '<p role="alert">Браузер не сохранил изменения. Скопируй важное, прежде чем закрыть или обновить страницу.</p>'
      : "") +
    (tab === "tasks" ? syncInvite() : "") +
    (tab === "home"
      ? homeScreen()
      : tab === "tasks"
        ? '<div class="grid">' +
          list() +
          '<aside class="stack">' +
          progress() +
          "</aside></div>"
        : tab === "stats"
          ? '<div class="grid">' + statistics() + "</div>"
          : tab === "utilities"
            ? utilities.gallery()
            : collection());
  polishViews();
  const select = $(".group-switch select");
  if (select) fillGroupSwitch(select);
}
// Keep the actual parent nodes so going back preserves the joke, focus and fields.
let previousPanel = null;
function dismissPanel() {
  if (!previousPanel) {
    dialog.close();
    return;
  }
  const { nodes, focus, scroll } = previousPanel;
  previousPanel = null;
  dialog.replaceChildren(...nodes);
  labelPanel();
  focus?.focus({ preventScroll: true });
  dialog.scrollTop = scroll;
}
dialog.addEventListener("cancel", (e) => {
  if (previousPanel) {
    e.preventDefault();
    dismissPanel();
  }
});
dialog.addEventListener("close", () => {
  if (!dialog.open) previousPanel = null;
});
function show(html) {
  $(".toast").classList.remove("visible");
  const source = dialog.open
    ? dialog.querySelector(".pair-detail,.detail,.settings,.schedule-editor,form[data-cloud=group]")
    : null;
  const content = document.createElement("template");
  content.innerHTML = html;
  const confirm = content.content.querySelector('[data-a="back"]');
  const nested =
    source &&
    (confirm ||
      content.content.querySelector("form") ||
      (source.matches(".pair-detail") &&
        content.content.querySelector(".reaction")));
  previousPanel = nested
    ? {
        nodes: [...dialog.childNodes],
        focus: dialog.querySelector(":focus"),
        scroll: dialog.scrollTop,
      }
    : null;
  const label = source?.matches("form[data-cloud=group]")
    ? "К выбору группы"
    : source?.matches(".schedule-editor")
    ? "К расписанию"
    : source?.matches(".pair-detail")
      ? "К паре"
      : source?.matches(".settings")
        ? "К настройкам"
        : "К задаче";
  const back =
    previousPanel && !confirm
      ? '<button class="link panel-back" data-a="back">' +
        icon("ArrowLeft", 17) +
        label +
        "</button>"
      : "";
  dialog.innerHTML = (confirm ? "" : close()) + back;
  dialog.append(content.content);
  labelPanel();
  decorateDialog();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const focus =
    dialog.querySelector("form[data-kind] input:not([type=date])") ||
    dialog.querySelector('[data-a="back"], .cross');
  focus?.focus({ preventScroll: true });
}
function labelPanel() {
  const title = dialog.querySelector("h2");
  if (title) {
    title.id = "dialog-title";
    dialog.setAttribute("aria-labelledby", title.id);
  } else dialog.removeAttribute("aria-labelledby");
}
function toast(msg) {
  clearTimeout(timer);
  $(".toast").textContent = msg;
  $(".toast").classList.add("visible");
  timer = setTimeout(() => $(".toast").classList.remove("visible"), 4500);
}
function change(msg, feedback = null) {
  taskFeedback = feedback;
  dialog.close();
  save();
  render();
  if (msg && !storageError) toast(msg);
}
function tone(type) {
  if (!data.sound || !window.AudioContext) return;
  actor ??= new AudioContext();
  actor.resume();
  const notes =
    type === "panic"
      ? [330, 270, 190]
      : type === "six"
        ? [440, 660, 440, 770]
        : [530, 790];
  notes.forEach((f, i) => {
    const a = actor.createOscillator(),
      gain = actor.createGain(),
      start = actor.currentTime + i * 0.092;
    a.frequency.value = f;
    gain.gain.setValueAtTime(0.055, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    a.connect(gain);
    gain.connect(actor.destination);
    a.start(start);
    a.stop(start + 0.2);
  });
}
function unlock(k) {
  if (!data.opened.includes(k)) {
    data.opened.push(k);
    save();
  }
}
function memePhoto(k) {
  return `<div class="photo ${k}"><img src="${images[k]}" alt="${art[k][0]}">${k === "six" ? "<em>6 &nbsp; 7</em>" : ""}</div>`;
}
function showTaskReaction(task, k, caption) {
  $(".toast").classList.remove("visible");
  unlock(k);
  change("", { task, k, caption });
  tone(k);
  const card = $(".task-reaction");
  card.querySelector(".cross").focus({ preventScroll: true });
  card.scrollIntoView({ block: "nearest" });
}
function openMeme(k) {
  unlock(k);
  render();
  tone(k);
  currentMeme = {
    k,
    caption: k === "tiger" ? numbers().caption : art[k][2],
  };
  show(
    `<div class="reaction">${memePhoto(k)}<h2>${art[k][0]}</h2><small class="edit-hint">Нажми на подпись, если хочешь её изменить.</small><button class="caption" data-a="caption" title="Изменить подпись">${esc(currentMeme.caption)} ${icon("Pencil", 15)}</button><div class="actions"><button class="primary" data-a="download">${icon("Download", 18)}Сохранить PNG</button>${navigator.share ? btn("share", "Share2", "Поделиться", "ib pale") : ""}</div><small role="alert"></small></div>`,
  );
}
async function exportMeme(share) {
  const { k, caption } = currentMeme,
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d"),
    img = new Image();
  img.src = images[k];
  await img.decode();
  await document.fonts.ready;
  canvas.width = 1080;
  canvas.height = 1080;
  ctx.fillStyle = "#374df2";
  ctx.fillRect(0, 0, 1080, 1080);
  if (img.width > img.height * 1.2) ctx.drawImage(img, 0, 0, 1080, 720);
  else ctx.drawImage(img, 180, 22, 720, 716);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 720, 1080, 360);
  ctx.fillStyle = "#16171d";
  ctx.font = "800 52px Manrope";
  ctx.textAlign = "center";
  let lines = [""];
  for (const word of caption.split(" ")) {
    let cur = (lines.at(-1) + " " + word).trim();
    if (ctx.measureText(cur).width > 985 && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = cur;
  }
  if (lines.length > 4) {
    ctx.font = "800 44px Manrope";
  }
  lines.forEach((l, i) =>
    ctx.fillText(
      l,
      540,
      865 + (i - (lines.length - 1) / 2) * Math.min(62, 260 / lines.length),
      992,
    ),
  );
  ctx.font = "800 30px Unbounded";
  ctx.fillStyle = "#374df2";
  ctx.fillText("хвосты", 540, 1033);
  const blob = await new Promise((r) => canvas.toBlob(r)),
    name = "hvosty-" + k + ".png";
  if (!blob) throw Error("PNG");
  if (share) {
    const files = [new File([blob], name, { type: "image/png" })];
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files });
      return;
    }
    throw Error("share");
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function detail(t) {
  const rush = !t.done && t.date === key();
  if (rush) unlock("cry");
  show(
    `<div class="detail">${rush ? keksBanner("fire") : sy(t.subject)}<p>${esc(t.subject)}</p><h2>${esc(t.title)}</h2><p class="deadline">${icon("Clock3", 17)}Срок · ${when(t.date)}, ${t.time}${t.done ? " · Сдано" : mins(t) < 0 ? " · Просрочено" : ""}</p><p class="note">${esc(t.note)}</p><div class="actions"><button class="primary" data-a="done:${t.id}">${icon(t.done ? "Undo2" : "Check", 19)}${t.done ? "Вернуть в работу" : "Отметить сданной"}</button>${btn("edit:" + t.id, "Pencil", "Изменить задачу", "ib pale")}${btn("remove:" + t.id, "Trash2", "Удалить задачу", "ib pale")}</div>${t.done ? "" : '<button class="link later" data-a="later:' + t.id + '">' + (t.date < key() ? "Перенести на завтра" : "Перенести на день") + "</button>"}</div>`,
  );
}
function field(name, title, value = "", type = "text", extra = "") {
  return (
    "<label>" +
    title +
    '<input required type="' +
    type +
    '" name="' +
    name +
    '" value="' +
    esc(value) +
    '" maxlength="70" ' +
    extra +
    "></label>"
  );
}
const otherSubject = "Другое";
function subjectName(value) {
  return value.trim().replace(/\s+/g, " ");
}
function scheduleSubjects(lessons) {
  const names = new Map();
  for (const { mai, subject } of lessons) {
    if (!mai) continue;
    const name = subjectName(subject);
    const key = name.toLocaleLowerCase("ru");
    if (key && key !== otherSubject.toLocaleLowerCase("ru") && !names.has(key))
      names.set(key, name);
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, "ru"));
}
function taskFields(t, subject, names) {
  const key = subjectName(subject).toLocaleLowerCase("ru");
  const selected = names.find((name) => name.toLocaleLowerCase("ru") === key);
  const custom = selected || subject === otherSubject ? "" : subject;
  return (
    field(
      "title",
      "Задача",
      t?.title,
      "text",
      'placeholder="Например, отчёт по оптике"',
    ) +
    `${t?.note ? "" : '<button type="button" class="add-description">' + icon("Plus", 16) + "Добавить описание</button>"}
    <label class="description" ${t?.note ? "" : "hidden"}>Описание<textarea name="note" rows="3" maxlength="1500" placeholder="Какие файлы приложить и куда их отправить?">${esc(t?.note)}</textarea></label>
    <div class="task-subject">
      <label for="subject-choice">Предмет</label>
      <div class="subject-choice">
        <select id="subject-choice" name="subject">
          <option>${otherSubject}</option>
          ${names.map((name) => `<option ${name === selected ? "selected" : ""}>${esc(name)}</option>`).join("")}
        </select>
        <input name="customSubject" aria-label="Свой предмет" autocomplete="off" placeholder="Свой предмет" maxlength="70" value="${esc(custom)}">
      </div>
    </div>`
  );
}
function form(t, pair = false, subject = t?.subject || "") {
  const kind = pair ? "пару" : "задачу";
  const names = scheduleSubjects(scheduleRows());
  show(
    "<h2>" +
      (t ? "Изменить " + kind : pair ? "Добавить пару" : "Новая задача") +
      '</h2><form data-kind="' +
      (pair ? "lesson" : "task") +
      '" data-id="' +
      (t?.id || "") +
      '">' +
      (pair
        ? field(
            "subject",
            "Предмет",
            subject,
            "text",
            'list="subjects" autocomplete="off" placeholder="Например, физика"',
          ) +
          '<datalist id="subjects">' +
          names.map((name) => `<option>${esc(name)}</option>`).join("") +
          "</datalist>"
        : taskFields(t, subject, names)) +
      (pair
        ? '<div class="two">' +
          field(
            "type",
            "Тип пары",
            lessonKind(t?.type || "ЛК"),
            "text",
            'list="lesson-types"',
          ) +
          '<datalist id="lesson-types"><option>ЛК</option><option>ПЗ</option><option>ЛР</option></datalist>' +
          field("room", "Аудитория", t?.room) +
          `</div><label>Преподаватель<input name="teacher" maxlength="160" placeholder="ФИО, если известно" value="${esc(t?.teacher)}"></label>`
        : "") +
      '<div class="two">' +
      field(
        "date",
        pair ? "Дата" : "Сдать до",
        t?.date || (pair ? day : key()),
        "date",
      ) +
      field(
        "time",
        pair ? "Начало" : "Время",
        t?.time || (pair ? "09:00" : "23:59"),
        "time",
      ) +
      "</div>" +
      (pair ? field("end", "Конец", t?.end || "10:30", "time") : "") +
      '<small role="alert"></small><button class="primary">' +
      (t ? "Сохранить" : pair ? "Добавить пару" : "Создать задачу") +
      "</button></form>",
  );
}
const pairReactions = {
  dawn: [
    "coffee",
    "А петухи-то в курсе?",
    "Я ещё вчера не закончил.",
    "Это пара или вылет в Турцию?",
  ],
  nine: [
    "wake",
    "Нифига себе, 9 утра!",
    "У меня на девять сон записан.",
    "Я поставил 8 будильников. Пришёл один.",
  ],
  morning: [
    "coffee",
    "Мне, пожалуйста, кофе. В ведро.",
    "Кофе взял. Осталось вспомнить, куда шёл.",
    "Можно мне ещё эспрессо в зачётку?",
  ],
  lunch: [
    "pasta",
    "А можно я доем и отвечу?",
    "Из всей пары я понял только «перерыв».",
    "У меня тут макароны по расписанию.",
  ],
  gap: [
    "coffee",
    "За это окно я успел съездить домой и пожалеть.",
    "Я уже забыл, что сегодня учусь.",
  ],
  afternoon: [
    "coffee",
    "Записал дату. Пока всё понятно.",
    "Кто кивнул, что всем понятно?",
    "Я моргнул. Откуда третья доска?",
  ],
  last: [
    "escape",
    "Последняя пара. Я уже собрался.",
    "Рюкзак застегнул потише. Слышал весь поток.",
    "Мысленно я уже в автобусе.",
  ],
  evening: [
    "cry",
    "У нас пара или ночная смена?",
    "Мам, я не гуляю. Я всё ещё на паре.",
  ],
};
const reactionIndex = new Map();
function pairReaction(lesson, lessons) {
  const minutes = (value) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  const start = minutes(lesson.time);
  const index = lessons.indexOf(lesson);
  const previous = lessons[index - 1];
  const longBreak = previous && start - minutes(previous.end) >= 90;
  const group =
    start === 540
      ? "nine"
      : start < 540
        ? "dawn"
        : start >= 18 * 60
          ? "evening"
          : start < 12 * 60
            ? "morning"
            : start < 14 * 60
              ? "lunch"
              : longBreak
                ? "gap"
                : index === lessons.length - 1
                  ? "last"
                  : "afternoon";
  const [image, ...captions] = pairReactions[group];
  const last = reactionIndex.get(lesson.id);
  const next = last?.group === group ? (last.index + 1) % captions.length : 0;
  reactionIndex.set(lesson.id, { group, index: next });
  return { image, caption: captions[next] };
}
function pairDetail(l) {
  const lessons = daily(l.date);
  const first = l.id === lessons[0].id;
  if (first) unlock("peng");
  const { image, caption } = pairReaction(l, lessons);
  show(
    `<div class="pair-detail">
       <div class="pair-joke">
         <img src="${images[image]}" alt="">
         <b>${esc(caption)}</b>
       </div>
       <div class="pair-heading">${sy(l.subject)}<div><small>${esc(lessonKind(l.type))}</small><h2>${esc(l.subject)}</h2></div></div>
       <p class="deadline">${icon("Clock3", 17)}${fmt(l.date)} · ${l.time} — ${l.end}</p>
       ${l.teacher ? '<p class="deadline">' + icon("GraduationCap", 17) + esc(l.teacher) + "</p>" : ""}
       <p class="deadline">${icon("MapPin", 17)}${l.room === "—" ? "Аудитория не указана" : esc(l.room)}</p>
       ${l.noticeId ? changeInfo(l.noticeId, true, false) : ""}
       ${l.mai && !l.noticeId ? '<div class="from-mai">' + icon("GraduationCap", 17) + (l.change === "move" ? " Перенос · " : l.change ? " Новости · " : " Расписание МАИ · ") + esc(account.group) + "</div>" : ""}
       <div class="actions"><button class="primary homework new-task">${icon("Plus", 20)} Новая задача</button>${l.mai ? "" : btn("editpair:" + l.id, "Pencil", "Изменить пару", "ib pale") + btn("droppair:" + l.id, "Trash2", "Удалить пару", "ib pale")}</div>
       ${first ? '<button class="link later" data-a="meme:peng">Открыта ачивка «На первую пару»</button>' : ""}
     </div>`,
  );
  pairHomework(l);
}
function confirmAction(title, note, a, button) {
  show(
    "<h2>" +
      esc(title) +
      "</h2><p>" +
      esc(note) +
      '</p><div class="actions"><button class="secondary" data-a="back">Отмена</button><button class="primary danger" data-a="' +
      a +
      '">' +
      button +
      "</button></div>",
  );
}
dialog.addEventListener("submit", (e) => {
  if (e.target.matches("[data-cloud]")) return;
  e.preventDefault();
  const f = e.target,
    o = Object.fromEntries(new FormData(f)),
    pair = f.dataset.kind === "lesson",
    a = pair ? data.lessons : data.tasks;
  for (const k in o) {
    o[k] = o[k].trim();
    if (!o[k] && f.elements[k].required) {
      f.querySelector("[role=alert]").textContent =
        "Заполни поле «" + f.elements[k].parentElement.textContent + "»";
      f.elements[k].focus();
      return;
    }
  }
  if (!pair) {
    if (o.subject === otherSubject && o.customSubject)
      o.subject = o.customSubject;
    delete o.customSubject;
  }
  if (pair && o.time >= o.end) {
    f.querySelector("[role=alert]").textContent =
      "Укажи время окончания пары позже её начала.";
    return;
  }
  const old = a.find((x) => x.id === f.dataset.id);
  showInvite = false;
  if (old) Object.assign(old, o, { example: false });
  else a.push({ ...o, id: id(), moves: 0, done: null });
  if (!pair && selectedSubject && selectedSubject !== o.subject)
    selectedSubject = "";
  if (pair) {
    day = o.date;
    weekView = false;
    tab = "home";
  } else if (old && filter === "late" && mins(old) >= 0) {
    filter = "todo";
  } else if (!old) {
    if (tab !== "home") tab = "tasks";
    filter = "todo";
    selectedSubject = "";
    if (tab === "home" && !homeTasks().slice(0, 4).includes(a.at(-1)))
      tab = "tasks";
  }
  if (hosted && localMode && !pair && !old && !data.syncOffered) {
    data.syncOffered = true;
    showInvite = true;
    change();
    $(".sync-invite")?.scrollIntoView({ block: "nearest" });
    return;
  }
  change(
    old ? "Запись изменена" : pair ? "Пара добавлена" : "Задача добавлена",
  );
  if (!old) {
    const action = pair ? "pair" : "detail";
    document.querySelector(`[data-a="${action}:${a.at(-1).id}"]`)?.scrollIntoView({block: "center"});
  }
});
function complete(t) {
  showInvite = false;
  if (t.done) {
    t.done = null;
    t.example = false;
    filter = "todo";
    change("Задача вернулась в список «В работе»");
    $(`[data-a="detail:${CSS.escape(t.id)}"]`)?.focus();
    return;
  }
  t.done = key();
  t.example = false;
  unlock("cool");
  const all = !pending().length,
    six = finished().length === 6 && data.tasks.length === 7,
    delta = mins(t);
  const k = all
    ? "rest"
    : six
      ? "six"
      : delta >= 0 && delta <= 1
        ? "panic"
        : "cool";
  const msg = all
    ? "Все работы сданы, а хвост остался только у меня."
    : six
      ? "Уже шесть из семи. Подожди с седьмой, я сделаю скрин."
      : delta >= 0 && delta <= 1
        ? "Пока я моргал, ты успел сдать работу за минуту до срока."
        : delta < 0
          ? "С опозданием, зато сдали. Из просроченных вычёркиваю."
          : [
              "Я бы тоже сдал работу, но у меня лапки.",
              "Ты ставишь галочку, а я ловлю мышку.",
              "Раз уж мы встали, давай заглянем в холодильник.",
            ][finished().length % 3];
  showTaskReaction(t, k, msg);
}
let taps = 0;
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-a]");
  if (!el) return;
  const [a, v] = el.dataset.a.split(":"),
    t = task(v),
    l = scheduleRows().find((x) => x.id === v);
  switch (a) {
    case "back":
      dismissPanel();
      return;
    case "close":
      dialog.close();
      return;
    case "utility":
      utilities.open(v);
      return;
    case "dismiss-reaction":
      taskFeedback = null;
      el.closest(".task-reaction").remove();
      ($(".row:not([hidden]) .tick") || $(".new-task"))?.focus();
      return;
    case "nav":
      showInvite = false;
      $(".toast").classList.remove("visible");
      if (v === "home") {
        day = key();
        weekView = false;
      }
      if (tab === v && v !== "home" && el.closest("nav")) {
        window.scrollTo(0, 0);
        return;
      }
      taskFeedback = null;
      tab = v;
      shelfMode = "all";
      selectedSubject = "";
      filter = "todo";

      if (tab === "stats") unlock("tiger");
      window.scrollTo(0, 0);
      break;
    case "filter":
      taskFeedback = null;
      selectedSubject = "";
      filter = v;
      break;
    case "jump":
      show(
        '<h2>К какой дате перейти?</h2><form data-cloud="dateJump">' +
          field("date", "Дата", day, "date") +
          (day !== key() || weekView
            ? '<button type="button" class="link" data-a="today">Сегодня</button>'
            : "") +
          '<button class="primary">Показать пары</button></form>',
      );
      return;
    case "today":
      if (dialog.open) dialog.close();
      day = key();
      weekView = false;
      break;
    case "period":
      weekView = v === "week";
      break;
    case "scroll-day": {
      const section = document.getElementById(el.getAttribute("aria-controls"));
      if (!section) return;
      day = v;
      section
        .querySelector(".day-heading button")
        .focus({ preventScroll: true });
      section.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      return;
    }
    case "day":
      weekView = false;
      day = v;
      break;
    case "week":
      day = shift(Number(v), day);
      break;
    case "settings":
      settings();
      return;
    case "reset-demo":
      if (!localMode) return;
      confirmAction(
        "Удалить гостевые записи?",
        "Из этого браузера исчезнут задачи, расписание и прогресс, а настройки вернутся к исходным. Записи в аккаунте останутся. Отменить удаление нельзя.",
        "confirm-reset-demo",
        "Удалить записи",
      );
      return;
    case "confirm-reset-demo":
      if (!localMode) return;
      dialog.close();
      openLocal(null, { reset: true });
      return;
    case "sound":
      data.sound = !data.sound;
      save();
      tone("cool");
      render();
      if (dialog.open) {
        el.setAttribute("aria-pressed", data.sound);
        el.innerHTML =
          icon(data.sound ? "Volume2" : "VolumeX") +
          " Звук реакций · " +
          (data.sound ? "вкл" : "выкл");
      }
      return;
    case "pet":
      tone(v);
      el.animate(
        [
          { transform: "rotate(-4deg)" },
          { transform: "rotate(4deg)" },
          { transform: "none" },
        ],
        {
          duration: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? 0
            : 280,
        },
      );
      toast(
        [
          "Я бы помог с отчётом, но я на клавиатуре лежу.",
          "Я уже вписал нас обоих на титульный лист.",
          "Меня в список авторов добавь.",
          "Если спросят, я здесь по обмену.",
        ][taps++ % 4],
      );
      return;
    case "add":
      form();
      return;
    case "edit-schedule":
      editSchedule();
      return;
    case "news": {
      const item = timetable.news[v];
      day = item.date;
      weekView = false;
      render();
      const target = document.getElementById("slot-" + item.rowId);
      if (!target) {
        $(".plan").scrollIntoView({ block: "start" });
        $(".jump").focus({ preventScroll: true });
        return;
      }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center" });
      return;
    }
    case "toggle-news": {
      const fromFooter = el.classList.contains("news-toggle");
      const fromTitle = el.closest("h2");
      $(".news").outerHTML = newsPanel(v);
      if (fromFooter) {
        const opening = v === "expanded";
        const target = opening ? $("#news-list li:nth-child(2) button") : $(".news-toggle");
        target.focus({ preventScroll: true });
        (opening ? target : $(".news")).scrollIntoView({ block: "nearest" });
      } else {
        $(fromTitle ? "#news-title button" : ".news-visibility").focus({ preventScroll: true });
      }
      return;
    }
    case "newpair":
      form(null, true);
      return;
    case "editpair":
      form(l, true);
      return;
    case "edit":
      form(t);
      return;
    case "pair":
      pairDetail(l);
      return;
    case "detail":
      detail(t);
      return;
    case "done":
      complete(t);
      return;
    case "later": {
      const next = shift(1, t.date < key() ? key() : t.date);
      show(
        '<div class="detail"><img class="mini" src="' +
          images.cry +
          '" alt=""><h2>Перенести задачу?</h2><p>Запланировать сдачу на ' +
          fmt(next) +
          " в " +
          t.time +
          '? В «Хвостах» дата изменится, а у преподавателя срок останется прежним.</p><div class="actions"><button class="secondary" data-a="back">Отмена</button><button class="primary" data-a="move:' +
          v +
          '">Перенести</button></div></div>',
      );
      return;
    }
    case "move":
      t.moves = (t.moves || 0) + 1;
      if (filter === "late") filter = "todo";
      t.date = shift(1, t.date < key() ? key() : t.date);
      t.example = false;
      if (!data.opened.includes("cry")) data.opened.push("cry");
      if (t.moves > 1) {
        showTaskReaction(
          t,
          "panic",
          `Новый срок в «Хвостах» — ${when(t.date).toLowerCase()}, ${t.time}. Хорошо, что я пишу карандашом.`,
        );
      } else change("Новый срок в «Хвостах» · " + when(t.date) + " в " + t.time);
      return;
    case "remove":
    case "droppair":
      confirmAction(
        t ? "Удалить задачу?" : "Удалить пару?",
        t ? t.title : l.subject,
        (t ? "delete:" : "delpair:") + v,
        "Удалить",
      );
      return;
    case "delete":
      data.tasks = data.tasks.filter((x) => x.id !== v);
      change("Задача удалена");
      return;
    case "delpair":
      data.lessons = data.lessons.filter((x) => x.id !== v);
      change("Пара удалена");
      return;
    case "meme":
      if (!data.opened.includes(v)) return unlockHelp(v);
      openMeme(v);
      return;
    case "caption": {
      const edit = document.createElement("textarea");
      edit.maxLength = 100;
      edit.rows = 3;
      edit.className = "mycaption";
      edit.setAttribute("aria-label", "Своя подпись");
      edit.value = currentMeme.caption;
      el.replaceWith(edit);
      dialog.querySelector(".edit-hint").textContent =
        "Своя подпись · до 100 знаков";
      edit.focus();
      edit.select();
      return;
    }
    case "share":
    case "download":
      if (dialog.querySelector(".mycaption")) {
        const caption = dialog
          .querySelector(".mycaption")
          .value.trim()
          .replace(/\s+/g, " ");
        if (!caption) {
          dialog.querySelector("[role=alert]").textContent =
            "Добавь подпись для мема.";
          return;
        }
        currentMeme.caption = caption;
        dialog.querySelector("[role=alert]").textContent = "";
      }
      try {
        await exportMeme(a === "share");
      } catch (error) {
        if (error.name !== "AbortError")
          dialog.querySelector("[role=alert]").textContent =
            a === "share"
              ? "Отправить мем не удалось. Сохрани картинку и отправь её из галереи."
              : "Картинка не сохранилась. Попробуй скачать её ещё раз.";
      }
      return;
  }
  render();
  if (["day", "period", "week", "today"].includes(a)) {
    const control =
      a === "today"
        ? $(".days .today")
        : document.querySelector('[data-a="' + el.dataset.a + '"]');
    control?.focus({ preventScroll: true });
    if (el.closest(".day-heading,.near"))
      $(".plan").scrollIntoView({ block: "start" });
  }
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      dismissPanel();
  }
});
let today = key();
setInterval(() => {
  if (dialog.open || !data || document.body.classList.contains("signed-out"))
    return;
  if (today !== key()) {
    if (day === today) day = key();
    today = key();
  }
  if (
    !document.querySelector("button:focus-visible, select:focus") &&
    !$(".subject-filter")?.value &&
    ["home", "tasks"].includes(tab)
  )
    render();
}, 60000);
