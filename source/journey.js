let shelfMode = "all",
  selectedSubject = "";
function spotlight(date = key()) {
  const dates = scheduleRows()
    .filter(activeLesson)
    .map((l) => l.date)
    .sort();
  const nearest = dates.find((d) => d >= date) || dates.at(-1);
  return nearest ? daily(nearest)[0] : undefined;
}
function paw(filled, size = 20) {
  return `<svg class="print${filled ? " inked" : ""}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 28 28" stroke="currentColor" stroke-width="1.6" fill="${filled ? "currentColor" : "none"}">
   <ellipse cx="4.3" cy="12" rx="2.6" ry="3.6" transform="rotate(-25 4.3 12)"/><ellipse cx="10.6" cy="6.8" rx="2.7" ry="3.9" transform="rotate(-10 10.6 6.8)"/>
   <ellipse cx="17.8" cy="6.8" rx="2.7" ry="3.9" transform="rotate(10 17.8 6.8)"/><ellipse cx="24" cy="12" rx="2.6" ry="3.6" transform="rotate(25 24 12)"/>
   <path d="M14 12q-3.1 0-5.3 3.8C7.2 18.2 4 20 6 23.7s5.3.8 8 .8 6 2.8 8-.8-1.2-5.5-2.7-7.9Q17.1 12 14 12Z"/></svg>`;
}
document.addEventListener("submit", (e) => {
  if (e.target.dataset.cloud === "dateJump") {
    e.preventDefault();
    day = e.target.elements.date.value;
    weekView = false;
    dialog.close();
    render();
    $(".jump").focus();
    return;
  }
});
function emptyTasks() {
  let title = "Задач пока нет";
  let tip = "Запиши, что нужно сдать и к какому сроку.";
  if (filter === "late") {
    title = "Просроченных задач нет";
    tip = pending().length
      ? "Ближайший срок можно посмотреть во вкладке «В работе»."
      : data.tasks.length ? "Ты уже сдал все работы." : "Если срок пройдёт, а задача останется в работе, ты увидишь её здесь.";
  } else if (filter === "done") {
    title = "Сданных работ пока нет";
    tip = pending().length
      ? "Поставь галочку рядом с задачей во вкладке «В работе», и она появится здесь."
      : "Как только отметишь первую работу сданной, она появится здесь.";
  } else if (finished().length) {
    title = "Все хвосты закрыты";
    tip = "Если поставил галочку случайно, сними её во вкладке «Сданы».";
  }
  return `<div class="empty"><b>${title}</b><small>${tip}</small></div>`;
}
function polishViews() {
  if (tab === "memes") applyShelf();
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
  const { date, subject, customSubject, note } = form.elements;
  if (form.dataset.kind === "task") {
    subject.onchange = () => {
      customSubject.hidden = customSubject.disabled =
        subject.value !== otherSubject;
    };
    subject.onchange();
    const add = form.querySelector(".add-description");
    if (add)
      add.onclick = () => {
        add.remove();
        note.closest("label").hidden = false;
        note.focus();
      };
  }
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
    form(null, false, l.subject);
    const f = dialog.querySelector("form");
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
            first ? "pair:" + first.id : needsGroup() ? "pick" : "newpair",
            first
              ? "К первой паре"
              : needsGroup()
                ? "Выбрать группу"
                : "Добавить пару",
          ]
        : k === "six" || k === "rest"
          ? ["nav:tasks", "К задачам"]
          : [taskAction, next ? "Открыть задачу" : "Новая задача"];
  const tip = {
    six: `Мем откроется, когда в списке будет ровно семь задач, а галочки будут стоять у шести. Сейчас сдано ${finished().length} из ${data.tasks.length}.`,
    rest: next ? `Когда отметишь все работы сданными, Кекс наконец выспится. В работе ещё ${pending().length}.`
      : "Добавь задачу, а когда справишься с ней, отметь её сданной.",
    panic: "Когда дважды перенесёшь срок одной и той же задачи, Кекс покажет, что он об этом думает.",
    cry: "Перенеси задачу на день или открой её, когда до срока останется не больше 15 минут.",
    peng: first ? "Открой первую пару дня, чтобы узнать, как Кекс пережил подъём."
      : "Когда в расписании появятся занятия, открой первую пару дня.",
    cool: next ? "Поставь галочку рядом с работой, которую уже сдал."
      : "Добавь задачу, а когда сдашь работу, поставь галочку рядом с ней.",
    tiger: "Загляни в итоги недели, и Кекс посчитает, сколько работ ты сдал.",
  };
  show(
    `<div class="locked-help">${icon("LockKeyhole", 26)}<h2>${art[k][0]}</h2><p>${tip[k] || art[k][1]}</p><button class="primary wide">${label}${icon("ArrowRight", 18)}</button></div>`,
  );
  dialog.querySelector(".locked-help button").onclick = () => {
    dialog.close();
    if (k === "peng" && first) {
      day = first.date;
      weekView = false;
      tab = "home";
      render();
      pairDetail(first);
    } else if (action === "add") form();
    else if (action === "pick") chooseGroup();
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
