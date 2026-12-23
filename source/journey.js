let guide = null,
  shelfMode = "all",
  selectedSubject = "";
function startGuide(step) {
  dialog.close();
  guide = { step, pet: data.pet || "cat", connect: false, short: step === 3 };
  document.body.classList.add("touring");
  drawGuide();
}
function spotlight(date = key()) {
  const dates = data.lessons.map((l) => l.date).sort();
  const nearest = dates.find((d) => d >= date) || dates.at(-1);
  return nearest ? daily(nearest)[0] : undefined;
}
const petNames = { cat: "Кекс", dog: "Макс" };
function paw(filled, size = 20) {
  return `<svg class="print${filled ? " inked" : ""}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 28 28" stroke="currentColor" stroke-width="1.6" fill="${filled ? "currentColor" : "none"}">
   <ellipse cx="4.3" cy="12" rx="2.6" ry="3.6" transform="rotate(-25 4.3 12)"/><ellipse cx="10.6" cy="6.8" rx="2.7" ry="3.9" transform="rotate(-10 10.6 6.8)"/>
   <ellipse cx="17.8" cy="6.8" rx="2.7" ry="3.9" transform="rotate(10 17.8 6.8)"/><ellipse cx="24" cy="12" rx="2.6" ry="3.6" transform="rotate(25 24 12)"/>
   <path d="M14 12q-3.1 0-5.3 3.8C7.2 18.2 4 20 6 23.7s5.3.8 8 .8 6 2.8 8-.8-1.2-5.5-2.7-7.9Q17.1 12 14 12Z"/></svg>`;
}
function stepTrail(step) {
  return `<div class="steps" role="progressbar" aria-label="Знакомство" aria-valuenow="${step}" aria-valuemin="0" aria-valuemax="3"><span>Шаг ${step} из 3</span><div class="trail">${[1, 2, 3].map((n) => paw(n <= step)).join("<i></i>")}</div></div>`;
}
function buddy(id, caption, selected, artKey) {
  return `<button type="button" class="pick-option" data-guide="${id}" aria-pressed="${selected}">
  <span><b>${petNames[id]}</b><small>${caption}</small></span>
  <svg class="doodle" viewBox="0 0 220 170" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
   ${id === "cat" ? '<path d="M20 50l11 6M28 34l9 11M44 30l1 9M182 23q3-14 15-10t0 17q-7 1-6 7m-1 7v1"/>' : '<path d="m19 5 3 8 9 1-7 6 2 9-7-5-8 4 3-9-7-6 9 0ZM181 43l9-13m0 22 13-6m-13 18 12 1"/>'}
  </svg>
  <img alt="" src="${originals[artKey]}"><i>${icon("Check", 16)}</i></button>`;
}
function choice(id, title, info, selected) {
  return `<button type="button" class="pick-option" data-guide="${id}" aria-pressed="${selected}"><span><b>${esc(title)}</b><small>${esc(info)}</small></span><i>${icon("Check", 16)}</i></button>`;
}
function drawGuide() {
  const { step, pet, connect, short } = guide;
  const dog = pet === "dog",
    friend = petNames[pet];
  const first = spotlight(),
    next = pending()[0];
  const title = [
    "Кто с тобой на пары?",
    localMode ? "Твоё расписание" : "Откуда взять пары?",
    "С чего начнём?",
  ][step - 1];
  const note =
    step === 1
      ? "Героя можно сменить в профиле."
      : step === 2
        ? localMode
          ? "Всё хранится в этом браузере. Свои пары можно добавить в расписании."
          : account.group
            ? "Твоя группа уже подключена."
            : "В демо уже есть пары и задания. Примеры пар можно заменить расписанием своей группы."
        : next
          ? friend + " просит разобраться с дедлайном."
          : friend +
            " на месте. Запиши первое задание или загляни в расписание.";
  $("header").innerHTML =
    `<div class="wrap"><div class="logo">${logo}хвосты</div>${step === 3 ? "" : '<button class="link" data-guide="skip">Пропустить</button>'}</div>`;
  let body = "";
  if (step === 1)
    body = `<div class="buddies">${buddy("cat", "А это на сегодня?!", !dog, "nerd")}${buddy("dog", "Лабу не ел. Честно.", dog, "max")}</div>`;
  if (step === 2) {
    const lesson = first
      ? when(first.date) + " · " + first.time + " · " + first.subject
      : "Пары можно добавить вручную";
    body = localMode
      ? '<div class="offline-info">' +
        icon("CalendarDays", 22) +
        esc(lesson) +
        "</div>"
      : choice(
          "keep",
          account?.group || (first ? "Оставить эти пары" : "Моё расписание"),
          lesson,
          !connect,
        );
    if (!localMode)
      body +=
        choice(
          "connect",
          account.group ? "Сменить группу МАИ" : "Подключить группу МАИ",
          "Выбрать институт, курс и группу",
          connect,
        ) + (connect ? picker() : "");
  }
  if (step === 3) {
    const go = (id, label, hint, symbol) =>
      `<button type="button" class="go-option" data-guide="${id}">${icon(symbol, 22)}<span><b>${esc(label)}</b><small>${esc(hint)}</small></span>${icon("ChevronRight", 20)}</button>`;
    body =
      `<img class="peek" src="${dog ? originals.paws : originals.six}" alt="">` +
      go(
        "task",
        next ? next.title : "Добавить задание",
        next
          ? when(next.date) + " до " + next.time + " · " + next.subject
          : "Предмет, дедлайн и заметка",
        "NotebookPen",
      ) +
      go(
        "lesson",
        first ? "Открыть первую пару" : "Добавить пару",
        first
          ? when(first.date) + " · " + first.time + " · " + first.subject
          : "Запиши время и аудиторию",
        "CalendarDays",
      );
  }
  $("main").innerHTML = `<section class="walk card"><form data-cloud="guide">
  ${short ? "" : stepTrail(step)}
  <h1 tabindex="-1">${title}</h1><p>${esc(note)}</p>${body}
  <small role="alert" class="auth-error"></small>
  <div class="walk-actions">${step > 1 && !short ? '<button type="button" class="secondary" data-guide="back">' + icon("ArrowLeft", 18) + " Назад</button>" : ""}<button class="primary" data-guide="next" type="submit">${step === 3 ? "На главную" : step === 2 && connect ? "Подключить" : "Дальше"} ${icon("ArrowRight", 19)}</button></div></form></section>`;
  if (step === 2 && connect) fillGroups($(".walk form"));
  window.scrollTo(0, 0);
  $(".walk h1").focus({ preventScroll: true });
}
function finishGuide(action) {
  data.pet = guide.pet;
  data.introDone = true;
  guide = null;
  document.body.classList.remove("touring");
  tab = "home";
  filter = "todo";
  day = key();
  shelfMode = "all";
  selectedSubject = "";
  save();
  const first = spotlight(),
    next = pending()[0];
  if (action === "lesson") {
    tab = "plan";
    if (first) day = first.date;
  }
  render();
  window.scrollTo(0, 0);
  if (action === "task") next ? detail(next) : form();
  if (action === "lesson") first ? pairDetail(first) : form(null, true);
}
document.addEventListener("submit", async (e) => {
  if (e.target.dataset.cloud === "dateJump") {
    e.preventDefault();
    day = e.target.elements.date.value;
    dialog.close();
    render();
    $(".jump").focus();
    return;
  }
  if (e.target.dataset.cloud !== "guide") return;
  e.preventDefault();
  if (!guide || busy) return;
  if (guide.step === 3) return finishGuide();
  if (guide.step === 2 && guide.connect) {
    const f = e.target,
      error = f.querySelector(".auth-error"),
      values = Object.fromEntries(new FormData(f));
    if (!values.group) {
      error.textContent = "Выбери группу МАИ.";
      return;
    }
    const button = f.querySelector(".primary"),
      prev = button.innerHTML;
    error.textContent = "";
    busy = true;
    button.textContent = "Загружаем пары…";
    f.setAttribute("aria-busy", "true");
    const enabled = document.querySelectorAll(
      ".walk :enabled,header [data-guide]",
    );
    enabled.forEach((el) => (el.disabled = true));
    try {
      await currentSave;
      if (failed) throw Error(failed);
      const payload = await requestApi("group", {
        faculty: values.faculty,
        group: values.group,
        uid: account.uid,
        revision,
      });
      setProfile(payload);
      guide.connect = false;
    } catch (err) {
      error.textContent = err.message;
      return;
    } finally {
      busy = false;
      enabled.forEach((el) => (el.disabled = false));
      button.innerHTML = prev;
      f.removeAttribute("aria-busy");
    }
  }
  guide.step++;
  drawGuide();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-guide]");
  if (!b || busy) return;
  const a = b.dataset.guide;
  if (a === "replay") return startGuide(1);
  if (!guide || a === "next") return;
  if (["skip", "task", "lesson"].includes(a)) return finishGuide(a);
  if (a === "cat" || a === "dog") {
    guide.pet = a;
    document
      .querySelectorAll(".buddies button")
      .forEach((el) => el.setAttribute("aria-pressed", el === b));
    return;
  }
  if (a === "back") guide.step--;
  else if (guide.connect === (a === "connect")) return;
  else guide.connect = a === "connect";
  drawGuide();
  if (a !== "back") $(".walk [data-guide=" + a + "]").focus();
});
function addReplay() {
  const group = dialog.querySelector(".settings");
  const button = document.createElement("button");
  button.className = "account-row";
  button.dataset.guide = "replay";
  button.innerHTML = icon("CircleHelp") + " Пройти знакомство ещё раз";
  group.insertBefore(
    button,
    group.querySelector("[data-cloud=reset],.wide") || null,
  );
}
function emptyTasks(home) {
  const late = !home && filter === "late",
    done = !home && filter === "done";
  const title = late
    ? "Просрочек нет"
    : done
      ? "Здесь будут сданные задания"
      : finished().length
        ? "Все хвосты закрыты"
        : "Пока нет заданий";
  const tip =
    (late || done) && pending().length
      ? "Текущие задания во вкладке «В работе»."
      : "Нажми «Добавить», чтобы записать задание.";
  return `<div class="empty"><b>${title}</b><small>${tip}</small></div>`;
}
function quickLesson() {
  const now = new Date().toTimeString().slice(0, 5),
    l = daily(key()).find((l) => l.end > now);
  const title = l ? (l.time <= now ? "Сейчас" : "В " + l.time) : "Сегодня";
  const subtitle = l
    ? l.subject + " · " + l.room
    : daily(key()).length
      ? "Пары закончились"
      : "В расписании пар нет";
  if (!l)
    return `<div class="quick-lesson">${icon("Coffee", 19)} <b>${title}</b><span>${subtitle}</span></div>`;
  return `<button class="quick-lesson" data-a="pair:${l.id}">${icon("CalendarDays", 19)} <b>${title}</b><span>${esc(subtitle)}</span>${icon("ChevronRight", 17)}</button>`;
}
function polishViews() {
  if (tab === "memes") applyShelf();
  const plan = $(".plan");
  if (plan && tab === "plan") {
    const dates = new Set(data.lessons.map((l) => l.date));
    for (const button of plan.querySelectorAll(".days button")) {
      const date = button.dataset.a.slice(4);
      button.setAttribute(
        "aria-label",
        fmt(date) + (dates.has(date) ? ", есть пары" : ", без пар"),
      );
      button.setAttribute("aria-pressed", date === day);
      button.classList.toggle("planned", dates.has(date));
    }
    const label = plan.querySelector(".month span");
    const jump = document.createElement("button");
    jump.className = "jump";
    jump.textContent =
      label.textContent[0].toUpperCase() + label.textContent.slice(1);
    jump.insertAdjacentHTML("beforeend", icon("CalendarDays", 16));
    jump.setAttribute("aria-label", "Выбрать дату, " + label.textContent);
    jump.onclick = () => {
      show(
        '<h2>К какой дате перейти?</h2><form data-cloud="dateJump">' +
          field("date", "Дата", day, "date") +
          '<button class="primary">Показать пары</button></form>',
      );
    };
    label.replaceWith(jump);
  }
  if (tab === "tasks") {
    const list = $(".tasks");
    const rows = [...list.querySelectorAll(".row")];
    const names = [
      ...new Set(rows.map((r) => r.querySelector(".tname small").textContent)),
    ].sort((a, b) => a.localeCompare(b, "ru"));
    if (names.length > 1) {
      const select = document.createElement("select");
      select.className = "subject-filter";
      select.setAttribute("aria-label", "Фильтр по предмету");
      select.append(
        new Option("Все предметы", ""),
        ...names.map((n) => new Option(n, n)),
      );
      list.querySelector(".filters").after(select);
      select.onchange = () => {
        selectedSubject = select.value;
        for (const row of rows)
          row.hidden =
            !!select.value &&
            row.querySelector(".tname small").textContent !== select.value;
        list.querySelector(".count").textContent = rows.filter(
          (r) => !r.hidden,
        ).length;
      };
      if (names.includes(selectedSubject)) {
        select.value = selectedSubject;
        select.onchange();
      } else selectedSubject = "";
    } else selectedSubject = "";
  }
}
function decorateDialog() {
  const form = dialog.querySelector("form[data-kind]");
  if (!form) return;
  const { date } = form.elements;
  const options = new Set([
    ...data.lessons.map((l) => l.subject),
    ...data.tasks.map((t) => t.subject),
    ...subjects,
  ]);
  form
    .querySelector("datalist")
    .replaceChildren(...Array.from(options, (s) => new Option(s, s)));
  const quick = document.createElement("div");
  quick.className = "shortcuts";
  for (const [label, n] of [
    ["Сегодня", 0],
    ["Завтра", 1],
    ["Через неделю", 7],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => {
      date.value = shift(n);
      date.dispatchEvent(new Event("change"));
    };
    quick.append(button);
  }
  date.onchange = () =>
    [...quick.children].forEach((el, i) =>
      el.setAttribute("aria-pressed", date.value === shift([0, 1, 7][i])),
    );
  date.onchange();
  if (form.dataset.kind === "lesson") {
    const times = date.closest(".two");
    times.before(date.parentElement, quick);
    times.append(form.elements.end.parentElement);
  } else date.closest(".two").after(quick);
  if (form.dataset.kind === "lesson") {
    const { time, end } = form.elements;
    if (!form.dataset.id) {
      time.onchange = () => {
        if (!time.value) return;
        const m = time.valueAsNumber / 60000 + 90;
        if (m < 1440) end.value = pad(Math.floor(m / 60)) + ":" + pad(m % 60);
      };
    }
  }
}
function pairHomework(l) {
  const b = dialog.querySelector(".homework");
  b.onclick = () => {
    form();
    const f = dialog.querySelector("form");
    f.elements.subject.value = l.subject;
    if (l.date > key()) {
      f.elements.date.value = l.date;
      f.elements.date.onchange();
    }
    f.elements.title.focus();
  };
}
function unlockHelp(k) {
  const next = pending()[0],
    first = spotlight();
  const taskAction = next ? "detail:" + next.id : "add";
  const [action, label] =
    k === "tiger"
      ? ["nav:stats", "Посмотреть итоги"]
      : k === "peng"
        ? [
            first ? "pair:" + first.id : "newpair",
            first ? "К первой паре" : "Добавить пару",
          ]
        : k === "six" || k === "rest"
          ? ["nav:tasks", "К заданиям"]
          : [taskAction, next ? "Открыть задание" : "Добавить задание"];
  const note =
    k === "six"
      ? "Всего заданий должно быть ровно семь. Сейчас сдано " +
        finished().length +
        " из " +
        data.tasks.length +
        "."
      : k === "rest"
        ? "Осталось в работе — " + pending().length + "."
        : k === "panic"
          ? "Перенеси одно и то же задание два раза."
          : "";
  show(
    `<div class="locked-help">${icon("LockKeyhole", 26)}<h2>${art[k][0]}</h2><p>${art[k][1]}. ${note}</p><button class="primary wide">${label}${icon("ArrowRight", 18)}</button></div>`,
  );
  dialog.querySelector(".locked-help button").onclick = () => {
    dialog.close();
    if (k === "peng" && first) {
      day = first.date;
      tab = "plan";
      render();
      pairDetail(first);
    } else if (action === "add") form();
    else if (action === "newpair") {
      day = key();
      form(null, true);
    } else if (action.startsWith("detail:")) detail(next);
    else document.querySelector('nav [data-a="' + action + '"]').click();
  };
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-shelf]");
  if (!button) return;
  shelfMode = button.dataset.shelf;
  applyShelf();
});
function applyShelf() {
  const mode = shelfMode;
  const button = document.querySelector('[data-shelf="' + mode + '"]');
  for (const item of document.querySelectorAll("[data-shelf]")) {
    item.classList.toggle("selected", button === item);
    item.setAttribute("aria-pressed", button === item);
  }
  for (const tile of document.querySelectorAll(".tile")) {
    tile.hidden =
      mode !== "all" && (mode === "open") === !!tile.querySelector(".locked");
  }
  $(".shelf-empty").hidden = !!$(".tile:not([hidden])");
}
