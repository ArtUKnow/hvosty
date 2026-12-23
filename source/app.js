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
  timer,
  currentMeme,
  actor;
const tabs = {
  home: ["House", "Сегодня"],
  tasks: ["ListTodo", "Задачи"],
  plan: ["CalendarDays", "Пары"],
  stats: ["ChartNoAxesColumn", "Итоги"],
  memes: ["Images", "Мемы"],
};
const art = {
  nerd: [
    "Так это на сегодня?!",
    "Открыть главную задачу",
    "Я, когда узнал, что «на следующей паре» — это сегодня",
  ],
  panic: [
    "Да ты шуешь",
    "Перенести задачу дважды",
    "Я просто моргнул. Почему уже дедлайн?",
  ],
  six: [
    "СИКС СЕВЕН",
    "Закрыть 6 из 7 задач",
    "Когда сдал 6 из 7 и дальше уже жалко портить цифры",
  ],
  cool: [
    "Зачётный Кекс",
    "Закрыть задачу",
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
    "Я иду на первую пару. Остальные написали «мысленно с тобой»",
  ],
  cry: [
    "Можно. А зачем?",
    "Отложить задачу",
    "Можно было начать месяц назад. А зачем?",
  ],
  rest: [
    "Хвостов нет",
    "Закрыть все задачи",
    "Все хвосты закрыты. Теперь можно спать.",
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
function banner() {
  const t = pending()[0],
    late = t && mins(t) < 0,
    urgent = t && mins(t) <= 15,
    won = !t && finished().length;
  const pic = t
    ? urgent || t.moves > 1
      ? "panic"
      : finished().length === 6 && data.tasks.length === 7
        ? "six"
        : "nerd"
    : won
      ? "cool"
      : "six";
  const title = !t
    ? won
      ? "Всё сдано.<br>Идём спать!"
      : "Где мои<br>задачи?"
    : late
      ? "Дедлайн<br>уже был?!"
      : urgent
        ? "ААА!<br>Успеваем?"
        : t.moves > 1
          ? "Опять<br>на завтра?"
          : pic === "six"
            ? "Сикс<br>севен!"
            : t.date === key()
              ? "Так это<br>на сегодня?!"
              : t.date === shift(1)
                ? "Время есть.<br>Целая ночь!"
                : "Успеем.<br>Наверное.";
  return `<section class="banner"><div class="lead"><div class="eyebrow">${icon(t ? "AlarmClock" : "PawPrint", 17)}${t ? (late ? "Срок прошёл · " : "Дедлайн · ") + when(t.date).toLowerCase() + " в " + t.time : "Свободный день"}</div><h1>${title}</h1><p>${t ? '<span class="hero-task">' + esc(t.title) + "</span>" + '<span class="dot"> · </span><span class="subj">' + esc(t.subject) + "</span>" : won ? "Хвостов нет. Даже странно." : "Запишем, пока помним."}</p>
 <div class="lead-actions"><button class="primary white" data-a="${t ? "detail:" + t.id : "add"}">${t ? 'Открыть<span class="task-word"> задачу</span>' : "Новая задача"}${icon(t ? "ArrowUpRight" : "Plus", 18)}</button>${t ? btn("done:" + t.id, "Check", "Отметить сданной — " + t.title, "tick lead-done") : ""}</div></div>
 <button class="pet" data-a="pet:${pic}" aria-label="Погладить Кекса"><img src="${images[pic]}" alt=""></button>
 <svg class="scribble" viewBox="0 0 360 290" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path stroke="#ffed6a" d="M36 60 17 42m39 8-7-28m26 20 4-16"/><path d="m313 119 9 10 16-2-9 13 4 14-14-6-12 9 2-17-12-9 15-1Z" stroke="#fff270"/><path d="M18 224q-19-25 2-34t0 14q-11 0-5-26l7-21m-13 9 13-9 6 14" stroke-width="3"/><path d="M308 41q5-16 16-11t-3 17q-7 3-6 10m-3 11 1 1"/></svg></section>`;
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
function list(home = false) {
  const l = home
    ? pending()
    : filter === "done"
      ? finished()
      : filter === "late"
        ? pending().filter((t) => mins(t) < 0)
        : pending();
  // The hero owns the first task, including its completion control.
  const items = home ? l.slice(1, 4) : l;
  if (home && !l.length) return "";
  if (home && !items.length)
    return '<div class="only-task">' + newTaskButton + "</div>";
  return (
    '<section class="tasks card">' +
    heading(
      home
        ? "Ещё задачи"
        : 'Задачи <span class="count">' + l.length + "</span>",
      newTaskButton,
    ) +
    (home
      ? ""
      : '<div class="filters">' +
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
        "</div>") +
    (items.map(row).join("") || emptyTasks(home)) +
    (home && l.length > 4
      ? '<small class="more-tasks">Ещё ' +
        (l.length - 4) +
        " в разделе «Задачи»</small>"
      : "") +
    "</section>"
  );
}
const weekStart = (k) => shift(-((new Date(k + "T12:00").getDay() + 6) % 7), k);
const daily = (k) =>
  data.lessons
    .filter((t) => t.date === k)
    .sort((a, b) => a.time.localeCompare(b.time));
const needsGroup = () => hosted && !account?.group;
function weekStrip(date, full) {
  const today = key(),
    start = weekStart(date);
  const dates = new Set(data.lessons.map((l) => l.date));
  return (
    '<div class="days">' +
    ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
      .map((label, i) => {
        const k = shift(i, start);
        const planned = dates.has(k);
        const current = k === today;
        const selected = full && k === date;
        const hint = planned
          ? ", есть пары"
          : needsGroup() || account?.warning
            ? ""
            : ", без пар";
        return `<button data-a="day:${k}" aria-label="${fmt(k)}${hint}"
      ${current ? 'aria-current="date"' : ""} ${full ? 'aria-pressed="' + selected + '"' : ""}
      class="${current ? "today" : ""} ${selected ? "chosen" : ""} ${planned ? "planned" : ""}">${label}<b>${Number(k.slice(-2))}</b></button>`;
      })
      .join("") +
    "</div>"
  );
}
function calendarTools(date) {
  const long = fmt(date, { weekday: "long", day: "numeric", month: "long" });
  const compact = fmt(date, { day: "numeric", month: "short" });
  return `<div class="month">
    <button class="jump" data-a="jump" aria-label="Выбрать дату, ${long}">${icon("CalendarDays", 18)}<span>${long}</span><span>${compact}</span></button>
    <div>${btn("week:-7", "ChevronLeft", "Неделей раньше")}<button class="backday" data-a="today" ${date === key() ? "disabled" : ""}>Сегодня</button>${btn("week:7", "ChevronRight", "Неделей позже")}</div>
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
function blankAgenda() {
  return `<div class="blank-agenda" aria-hidden="true">
    <div class="slot-head"><span>Время</span><span>Предмет</span><span>Ауд.</span></div>
    ${maiSlots.map(([start, end]) => `<div class="slot">${lessonTime(start, end)}<span>—</span><span>—</span></div>`).join("")}
  </div>`;
}
function pairList(date) {
  const lessons = daily(date),
    now = pad(new Date().getHours()) + ":" + pad(new Date().getMinutes());
  return `<div class="pairs">${
    lessons
      .map((l) => {
        const live = date === key() && l.time <= now && now < l.end;
        return `<button class="lesson ${live ? "live" : ""}" data-a="pair:${l.id}">${lessonTime(l.time, l.end)}<i class="s${Math.max(subjects.indexOf(l.subject), 0)}"></i><span class="lesson-info"><b>${esc(l.subject)}</b><small>${live ? "<strong>Сейчас · </strong>" : ""}${esc(l.type)}</small><span class="room">${esc(l.room)}</span></span>${icon("ChevronRight", 18)}</button>`;
      })
      .join("") ||
    (needsGroup() || account?.warning
      ? ""
      : '<div class="empty">' + icon("Coffee", 26) + "<b>Пар нет</b></div>")
  }</div>`;
}
function schedule(full = false) {
  const date = full ? day : key();
  const blank = !account?.group && !data.lessons.length;
  const content = blank ? blankAgenda() : pairList(date);
  const title = full
    ? calendarTools(date)
    : heading(
        navDrawing("plan") + "Расписание",
        "<small>Сегодня, <span>" + fmt(date) + "</span></small>",
      );
  const action = needsGroup()
    ? `<button class="primary group-link" data-cloud="pick">${icon("GraduationCap", 20)}Выбрать группу</button>`
    : full || blank
      ? `<button class="primary add-pair" data-a="newpair">${icon("Plus", 18)}Добавить пару</button>`
      : "";
  return `<section class="card plan ${blank ? "start-plan" : ""}" aria-label="Расписание">
    ${title}
    ${full || blank ? weekStrip(date, full) : ""}
    ${content}
 ${action}</section>`;
}
function progress() {
  const done = finished().length,
    n = data.tasks.length;
  if (!n)
    return (
      '<section class="progress no-tasks"><div class="line"><b>Мой прогресс</b>' +
      '</div><small>Здесь появятся первые сдачи</small><img alt="" src="' +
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
  return `<section class="progress"><div class="line"><b>Мой прогресс</b></div><div class="numbers">${done} <span>из ${n} сдано</span></div><div class="task-trail" role="progressbar" aria-label="Сдано задач" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${done}">${trail}</div><img src="${images.cool}" alt=""></section>`;
}
function collection() {
  return (
    '<section class="collection">' +
    heading('Мемы <span class="count">' + data.opened.length + " из 8</span>") +
    '<div class="filters shelf"><button class="selected" aria-pressed="true" data-shelf="all">Все</button><button aria-pressed="false" data-shelf="open">Открытые</button><button aria-pressed="false" data-shelf="locked">Закрытые</button></div><div class="tiles">' +
    Object.entries(art)
      .map(([k, [name, hint]]) => {
        const open = data.opened.includes(k);
        return `<button class="tile card" data-a="meme:${k}"><div class="photo ${k} ${open ? "" : "locked"}"><img src="${images[k]}" alt="">${open ? "" : icon("LockKeyhole", 25)}</div><div><b>${name}</b><small>${open ? "Открыть мем" : hint}</small></div></button>`;
      })
      .join("") +
    '</div><p class="shelf-empty" hidden>Все мемы уже открыты.</p></section>'
  );
}
function numbers() {
  const start = shift(-6),
    d = finished().filter((t) => t.done >= start && t.done <= key()).length;
  return {
    d,
    count: pending().length,
    caption:
      "За 7 дней сдано: " +
      d +
      ". Осталось: " +
      pending().length +
      ". Вот такие дела, собачка.",
  };
}
function statistics() {
  const { d, caption, count } = numbers();
  const totals = Array.from(
    { length: 7 },
    (_, i) => finished().filter((t) => t.done === shift(i - 6)).length,
  );
  const max = Math.max(1, ...totals);
  return `<section class="card stats">${heading("За последние 7 дней")}<p>${fmt(shift(-6))} — ${fmt(key())}</p><div class="results"><strong>${d}</strong> сдано за неделю <span>В работе <b>${count}</b></span></div>${d ? "" : '<p class="quiet-week">За эти семь дней сдач не было. Отметь задачу сданной, и она появится здесь.</p>'}<div class="chart" ${d ? "" : "hidden"}>${Array.from(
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
<h2>Итоги недели</h2><img src="${images.tiger}" alt="Тигр делится новостями с собакой в аудитории"><p>${caption}</p><button class="primary" data-a="meme:tiger">Сделать мем ${icon("Share2", 18)}</button></section>`;
}
function startTasks() {
  return `<section class="card start-tasks">
    <h2>${navDrawing("tasks")}Задачи</h2>
    <div class="start-cat" aria-hidden="true">
      <img src="${images.nerd}" alt="">
      <svg viewBox="0 0 160 80" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
        <path stroke="#1746ba" d="M22 30 10 21m20 1-4-13M16 40 6 38"/>
        <path fill="#ffdf67" stroke="#192238" stroke-width="2" d="m134 7 3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/>
      </svg>
    </div>
    <p>Что нужно сдать <br>и к какому сроку?</p>
    ${newTaskButton}
  </section>`;
}
function homeScreen() {
  const noPlan = !account?.group && !data.lessons.length;
  const first = noPlan && !data.tasks.length;
  return `<div class="grid home-grid ${first ? "first-visit" : ""}">
      <div class="stack agenda">${schedule()}${data.tasks.length ? progress() : ""}</div>
      <div class="stack work">${data.tasks.length ? banner() + list(true) : startTasks()}</div>
    </div>`;
}
function render() {
  if (!data || document.body.classList.contains("signed-out")) return;
  header();
  $("main").innerHTML =
    (storageError
      ? '<p role="alert">Браузер заблокировал сохранение. Изменения действуют до закрытия страницы.</p>'
      : "") +
    (tab === "home" || tab === "tasks" ? syncInvite() : "") +
    (tab === "home"
      ? homeScreen()
      : tab === "tasks"
        ? '<div class="grid">' +
          list() +
          '<aside class="stack">' +
          progress() +
          "</aside></div>"
        : tab === "plan"
          ? '<div class="single">' + schedule(true) + "</div>"
          : tab === "stats"
            ? '<div class="grid">' + statistics() + "</div>"
            : collection());
  personalize();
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
    ? dialog.querySelector(".pair-detail,.detail,.settings")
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
  const label = source?.matches(".pair-detail")
    ? "К паре"
    : source?.matches(".settings")
      ? "В профиль"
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
function change(msg) {
  dialog.close();
  save();
  render();
  if (msg) toast(msg);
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
function reaction(k, caption = "", action = "") {
  unlock(k);
  render();
  tone(k);
  currentMeme = {
    k,
    caption: caption || (k === "tiger" ? numbers().caption : art[k][2]),
  };
  show(
    `<div class="reaction"><div class="photo ${k}"><img src="${images[k]}" alt="${art[k][0]}">${k === "six" ? "<em>6 &nbsp; 7</em>" : ""}</div><h2>${art[k][0]}</h2><small class="edit-hint">Нажми на подпись, чтобы изменить её</small><button class="caption" data-a="caption" title="Изменить подпись">${esc(currentMeme.caption)} ${icon("Pencil", 15)}</button>${action}<div class="actions"><button class="primary" data-a="download">${icon("Download", 18)}Сохранить PNG</button>${navigator.share ? btn("share", "Share2", "Поделиться", "ib pale") : ""}</div><small role="alert"></small></div>`,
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
  const rush = mins(t) <= 15 && mins(t) > 0 && !t.done;
  if (rush) unlock("cry");
  show(
    `<div class="detail">${rush ? '<img class="mini" src="' + images.cry + '" alt="">' : sy(t.subject)}<p>${esc(t.subject)}</p><h2>${esc(t.title)}</h2><p class="deadline">${icon("Clock3", 17)}Срок · ${when(t.date)}, ${t.time}${t.done ? " · Сдано" : mins(t) < 0 ? " · Просрочено" : ""}</p><p class="note">${esc(t.note)}</p><div class="actions"><button class="primary" data-a="done:${t.id}">${icon(t.done ? "Undo2" : "Check", 19)}${t.done ? "Вернуть в работу" : "Отметить сданной"}</button>${btn("edit:" + t.id, "Pencil", "Изменить задачу", "ib pale")}${btn("remove:" + t.id, "Trash2", "Удалить задачу", "ib pale")}</div>${t.done ? "" : '<button class="link later" data-a="later:' + t.id + '">' + (t.date < key() ? "Перенести на завтра" : "Перенести на день") + "</button>"}</div>`,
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
function form(t, pair = false) {
  const kind = pair ? "пару" : "задачу";
  show(
    "<h2>" +
      (t ? "Изменить " + kind : pair ? "Добавить пару" : "Новая задача") +
      '</h2><form data-kind="' +
      (pair ? "lesson" : "task") +
      '" data-id="' +
      (t?.id || "") +
      '">' +
      (pair
        ? ""
        : field(
            "title",
            "Задача",
            t?.title,
            "text",
            'placeholder="Что нужно сдать?"',
          )) +
      field(
        "subject",
        "Предмет",
        t?.subject,
        "text",
        'list="subjects" placeholder="Например, физика"',
      ) +
      '<datalist id="subjects">' +
      subjects.map((s) => "<option>" + s + "</option>").join("") +
      "</datalist>" +
      (pair
        ? '<div class="two">' +
          field("type", "Тип пары", t?.type || "Лекция") +
          field("room", "Аудитория", t?.room) +
          "</div>"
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
      (pair
        ? field("end", "Конец", t?.end || "10:30", "time")
        : '<label>Заметка<textarea name="note" rows="3" maxlength="1500" placeholder="Что важно не забыть?">' +
          esc(t?.note) +
          "</textarea></label>") +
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
       <div class="pair-heading">${sy(l.subject)}<div><small>${esc(l.type)}</small><h2>${esc(l.subject)}</h2></div></div>
       <p class="deadline">${icon("Clock3", 17)}${fmt(l.date)} · ${l.time} — ${l.end}</p>
       <p class="deadline">${icon("MapPin", 17)}${esc(l.room)}</p>
       ${l.mai ? '<div class="from-mai">' + icon("GraduationCap", 17) + " Расписание МАИ · " + esc(account.group) + "</div>" : ""}
       <div class="actions"><button class="primary homework">${icon("NotebookPen", 18)} Новая задача</button>${l.mai ? "" : btn("editpair:" + l.id, "Pencil", "Изменить пару", "ib pale") + btn("droppair:" + l.id, "Trash2", "Удалить пару", "ib pale")}</div>
       ${first ? '<button class="link later" data-a="meme:peng">Открыт мем «На первую пару»</button>' : ""}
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
    if (!o[k] && k !== "note") {
      f.querySelector("[role=alert]").textContent =
        "Заполни поле «" + f.elements[k].parentElement.textContent + "»";
      f.elements[k].focus();
      return;
    }
  }
  if (pair && o.time >= o.end) {
    f.querySelector("[role=alert]").textContent =
      "Пара должна закончиться позже, чем началась.";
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
    tab = "plan";
  } else if (!old) {
    if (tab === "plan" || tab === "memes") tab = "tasks";
    filter = "todo";
    selectedSubject = "";
    if (tab === "home" && !pending().slice(0, 4).includes(a.at(-1)))
      tab = "tasks";
  }
  if (hosted && localMode && !pair && !old && !data.syncOffered) {
    data.syncOffered = true;
    showInvite = true;
    change();
    window.scrollTo(0, 0);
    return;
  }
  change(
    old ? "Изменения сохранены" : pair ? "Пара добавлена" : "Задача добавлена",
  );
});
function complete(t) {
  showInvite = false;
  if (t.done) {
    t.done = null;
    t.example = false;
    filter = "todo";
    change("Задача снова в работе");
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
    ? "Всё сдано. А теперь я официально на чилле."
    : six
      ? "Сдано 6 из 7. Можно я побуду в этом моменте?"
      : delta >= 0 && delta <= 1
        ? "За минуту до дедлайна. Самый спокойный студент факультета."
        : delta < 0
          ? "Дедлайн прошёл, а мы остались. Задача закрыта."
          : [
              "Лаба ушла. Знания, надеюсь, остались.",
              "Препод ещё не знает, какой специалист выходит на рынок.",
              "Сдано. Можно открывать холодильник в четвёртый раз.",
            ][finished().length % 3];
  save();
  reaction(
    k,
    msg,
    '<button class="link" data-a="done:' +
      t.id +
      '">Отменить отметку о сдаче</button>',
  );
}
let taps = 0;
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-a]");
  if (!el) return;
  const [a, v] = el.dataset.a.split(":"),
    t = task(v),
    l = data.lessons.find((x) => x.id === v);
  switch (a) {
    case "back":
      dismissPanel();
      return;
    case "close":
      dialog.close();
      return;
    case "nav":
      showInvite = false;
      $(".toast").classList.remove("visible");
      if (tab === v && el.closest("nav")) {
        window.scrollTo(0, 0);
        return;
      }
      tab = v;
      shelfMode = "all";
      selectedSubject = "";
      filter = "todo";
      if (tab === "home") day = key();
      if (tab === "stats") unlock("tiger");
      window.scrollTo(0, 0);
      break;
    case "filter":
      selectedSubject = "";
      filter = v;
      break;
    case "jump":
      show(
        '<h2>К какой дате перейти?</h2><form data-cloud="dateJump">' +
          field("date", "Дата", day, "date") +
          '<button class="primary">Показать пары</button></form>',
      );
      return;
    case "today":
      day = key();
      break;
    case "day":
      if (tab === "home") {
        showInvite = false;
        tab = "plan";
        window.scrollTo(0, 0);
      }
      day = v;
      break;
    case "week":
      day = shift(Number(v), day);
      break;
    case "settings":
      settings();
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
          "Мур. А отчёт кто писать будет?",
          "Я сделал титульник. Дальше ты.",
          "Меня в список авторов добавь.",
          "Я вообще с другого факультета.",
        ][taps++ % 4],
      );
      return;
    case "add":
      form();
      return;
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
          '" alt=""><h2>Можно. А зачем?</h2><p>Перенести личный срок на ' +
          fmt(next) +
          " в " +
          t.time +
          '? У преподавателя срок останется прежним.</p><div class="actions"><button class="secondary" data-a="back">Отмена</button><button class="primary" data-a="move:' +
          v +
          '">Перенести</button></div></div>',
      );
      return;
    }
    case "move":
      t.moves++;
      t.date = shift(1, t.date < key() ? key() : t.date);
      t.example = false;
      unlock("cry");
      save();
      if (t.moves > 1)
        reaction(
          "panic",
          "Перенос № " + t.moves + ". Задача уже видела больше дат, чем я.",
        );
      else change("Личный срок изменён · " + when(t.date) + " в " + t.time);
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
      reaction(v);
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
              ? "Браузер не поддерживает отправку. Сохрани PNG."
              : "Не удалось сохранить PNG.";
      }
      return;
  }
  render();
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
    !document.querySelector("button:focus-visible, .subject-filter:focus") &&
    !$(".subject-filter")?.value &&
    ["home", "plan", "tasks"].includes(tab)
  )
    render();
}, 60000);
