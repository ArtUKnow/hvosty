let account = null,
  revision = 0,
  groups = null,
  currentSave = Promise.resolve(),
  saving = 0,
  failed = null,
  localMode = !hosted;
function sticker(i) {
  const parts = [
    '<ellipse cx="16" cy="8" rx="11" ry="5" fill="#bea3ff"/><path d="M5 8v16c0 6 22 6 22 0V8c0 6-22 6-22 0Z" fill="#9670ef"/><path d="M5 16c0 6 22 6 22 0M10 15v2m11-2v2"/><path stroke="white" d="M10 24h3"/>',
    '<rect x="5" y="3" width="22" height="26" rx="5" fill="#ffad54"/><rect x="9" y="7" width="14" height="7" rx="2" fill="#fff"/><path d="M12 9v2m7-2v2M10 19h2m4 0h1m4 0h1m-12 5h2m4 0h1m4-1v2"/>',
    '<path d="m4 28 2-9L21 4c4-4 11 3 7 7L13 26Z" fill="#f973ad"/><path d="m6 19 7 7-9 2Z" fill="#fff2b1"/><path d="m18 7 7 7M15 10l7 7M8 26l-3 1"/>',
    '<path d="M10 5h13a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-8l-7 5v-6a6 6 0 0 1-5-6v-6a7 7 0 0 1 7-7Z" fill="#78e5be"/><path d="M11 12v2m10-2v2m-9 4q4 5 8 0"/>',
    '<rect x="3" y="5" width="26" height="21" rx="4" fill="#87bcff"/><path d="M4 11h24M8 8h1m3 0h1M12 15l-4 3 4 3m8-6 4 3-4 3"/>',
    '<path d="m15 2 4 9 11 2-8 7 1 10-8-5-10 4 3-10-6-8 10-1Z" fill="#ffdd4a"/><path d="M12 14v2m7-2v2m-6 4q3 2 5 0"/>',
    '<rect x="6" y="3" width="21" height="26" rx="4" fill="#ffe071"/><path d="M11 4v24M4 10h4m-4 7h4m-4 6h4M16 10h7m-7 4h5"/>',
  ];
  return (
    '<svg aria-hidden="true" viewBox="0 0 32 32" width="31" height="31" fill="none" stroke="#26223a" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85">' +
    parts[i] +
    "</svg>"
  );
}
function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(storage));
  } catch (e) {
    storageError = true;
    return null;
  }
}
function setProfile(payload, initialTab = "home") {
  account = payload.account;
  shelfMode = "all";
  selectedSubject = "";
  revision = payload.revision;
  data = payload.state;
  data.pet = "cat";
  data.lessons.push(...payload.lessons);
  localMode = false;
  storageError = false;
  showInvite = false;
  failed = null;
  document.body.classList.remove("signed-out");
  if (tab !== "plan" || initialTab !== "plan") day = key();
  tab = initialTab;
  filter = "todo";
  reactionIndex.clear();
  render();
  window.scrollTo(0, 0);
}
let showInvite = false;

function personalState() {
  const { tasks, lessons, pet, sound, opened } = data;
  return { tasks, lessons: lessons.filter((l) => !l.mai), pet, sound, opened };
}

function openLocal(previousDemo) {
  localMode = true;
  showInvite = false;
  storageError = false;
  const saved = readLocal();
  data = saved || blankPlanner();
  // Retain personal edits from the former temporary profile, never its samples.
  if (!saved && previousDemo?.account?.demo) {
    const { faculty, group, updated, warning } = previousDemo.account;
    data = previousDemo.state;
    data.schedule = { faculty, group, updated, warning };
    data.lessons.push(...previousDemo.lessons);
  }
  if (data.demo || (previousDemo?.account?.demo && !saved)) {
    data.tasks = data.tasks.filter((t) => !t.example);
    data.lessons = data.lessons.filter((l) => !l.example);
    data.opened = data.opened.filter(
      (k) => k !== "cool" || data.tasks.some((t) => t.done),
    );
    delete data.demo;
  }
  data.pet = "cat";
  account = hosted ? (data.schedule ??= {}) : null;
  document.body.classList.remove("signed-out");
  tab = "home";
  shelfMode = "all";
  selectedSubject = "";
  day = key();
  filter = "todo";
  reactionIndex.clear();
  if (!storageError) save();
  render();
  window.scrollTo(0, 0);
}

let scheduleRequest = 0;
async function loadGuestSchedule({ faculty, group }) {
  const requestId = ++scheduleRequest;
  const previous = account;
  const { lessons, ...info } = await requestApi("schedule", { faculty, group });
  if (!localMode || previous !== account || requestId !== scheduleRequest)
    return;
  data.lessons = data.lessons.filter((l) => !l.mai).concat(lessons);
  account = data.schedule = info;
  save();
}

function syncInvite() {
  if (
    !localMode ||
    !hosted ||
    !showInvite ||
    !data.tasks.length ||
    storageError
  )
    return "";
  return `<aside class="sync-invite" role="status">
    <div><b>Задача сохранена в этом браузере</b>
    <small>Создай аккаунт, чтобы видеть свои записи и на других устройствах.</small></div>
    <button class="link" data-cloud="signup">Создать аккаунт</button>
    <button class="ib" data-cloud="later" aria-label="Скрыть предложение">${icon("X", 18)}</button>
  </aside>`;
}
async function requestApi(route, values) {
  const ctrl = new AbortController(),
    timeout = setTimeout(() => ctrl.abort(), 22000);
  try {
    const r = await fetch("/api/" + route, {
      signal: ctrl.signal,
      credentials: "same-origin",
      cache: "no-store",
      ...(values
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values),
          }
        : {}),
    });
    if (!r.headers.get("content-type")?.includes("application/json"))
      throw Error(
        r.status === 429
          ? "Слишком много попыток. Попробуйте через минуту."
          : "Сервис временно недоступен. Попробуйте снова.",
      );
    const obj = await r.json();
    if (!r.ok) throw Error(obj.error || "Не удалось выполнить запрос.");
    return obj;
  } catch (e) {
    if (e.name === "AbortError" || e instanceof TypeError)
      throw Error(
        "Связь с сервером прервалась. Проверьте интернет и повторите.",
      );
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}
function save() {
  if (localMode) {
    try {
      localStorage.setItem(storage, JSON.stringify(data));
      storageError = false;
    } catch (e) {
      storageError = true;
    }
    return;
  }
  const snapshot = structuredClone(personalState());
  const uid = account.uid;
  saving++;
  currentSave = currentSave
    .then(async () => {
      const resp = await requestApi("state", {
        uid,
        revision,
        state: snapshot,
      });
      revision = resp.revision;
      failed = null;
    })
    .catch((e) => {
      failed = e.message;
    })
    .finally(() => {
      saving--;
      syncNotice();
    });
}
function syncNotice() {
  let area = document.getElementById("cloud-error");
  if (!area) {
    area = document.createElement("div");
    area.id = "cloud-error";
    area.setAttribute("role", "alert");
    document.body.appendChild(area);
  }
  area.innerHTML = failed
    ? "Изменения не сохранены. " +
      esc(failed) +
      ' <button data-cloud="retry">Повторить</button>'
    : "";
}
window.addEventListener("beforeunload", (event) => {
  if (saving || failed) {
    event.preventDefault();
    event.returnValue = "";
  }
});
function picker() {
  return `<div class="choose-group">
    <label>Номер группы<input name="searchGroup" type="search" autocomplete="off" spellcheck="false" maxlength="60" placeholder="Введи номер группы" disabled></label>
    <div class="group-results"></div>
    <small class="group-match" role="status"></small>
    <div class="group-divider">или выбери из списка</div>
    <div class="course-group">
      <label>Институт<select name="faculty" required disabled><option value="">Загрузка…</option></select></label>
      <label>Курс<select name="course" required disabled><option value="">Курс</option></select></label>
    </div>
    <label>Группа<select name="group" required disabled><option value="">Выбери группу</option></select></label>
    <small class="group-info" role="status"></small>
  </div>`;
}
// Resolve only against the published catalogue. The year alone doesn't determine the course.
function groupKey(name) {
  const latin = {
    M: "М",
    O: "О",
    B: "Б",
    A: "А",
    C: "С",
    K: "К",
    P: "Р",
    T: "Т",
    X: "Х",
    E: "Е",
    V: "В",
  };
  return name
    .toUpperCase()
    .replace(/[\s\-‐‑–—]/g, "")
    .replace(/[A-Z]/g, (c) => latin[c] || c);
}
function selectOptions(
  sel,
  names,
  placeholder,
  current,
  label = (value) => value,
) {
  sel.replaceChildren(new Option(placeholder, ""));
  for (const name of names) sel.add(new Option(label(name), name));
  sel.disabled = !names.length;
  if (names.includes(current)) sel.value = current;
}
async function fillGroups(form) {
  const { faculty, course, group, searchGroup } = form.elements;
  const info = form.querySelector(".group-info"),
    results = form.querySelector(".group-results"),
    status = form.querySelector(".group-match"),
    submit = form.querySelector(".primary"),
    error = form.querySelector(".auth-error");
  info.textContent = "Загружаем группы МАИ…";
  try {
    if (!groups) {
      const response = await requestApi("groups");
      groups = response.groups;
      info.textContent = response.warning || "";
    } else info.textContent = "";
    if (!form.isConnected || !dialog.open) return;
    const unique = (arr, k) =>
      [...new Set(arr.map((x) => x[k]))].sort((a, b) =>
        a.localeCompare(b, "ru", { numeric: true }),
      );
    const matches = () => groups.filter((x) => x.fac === faculty.value);
    const showGroups = (current) => {
      selectOptions(
        group,
        unique(
          matches().filter((x) => x.course === course.value),
          "name",
        ),
        "Выбери группу",
        current?.name,
      );
      submit.disabled = !group.value;
    };
    const showCourses = (current) => {
      selectOptions(
        course,
        unique(matches(), "course"),
        "Курс",
        current?.course,
      );
      showGroups(current);
    };
    const showSelection = (current) => {
      faculty.value = current?.fac || "";
      showCourses(current);
    };
    const clearSearch = () => {
      searchGroup.value = "";
      results.replaceChildren();
      status.textContent = "";
      error.textContent = "";
    };
    selectOptions(faculty, unique(groups, "fac"), "Институт", null, (name) =>
      name.replace(/^Институт №/, ""),
    );
    faculty.onchange = () => {
      clearSearch();
      showCourses();
    };
    course.onchange = () => {
      clearSearch();
      showGroups();
    };
    group.onchange = () => {
      clearSearch();
      submit.disabled = !group.value;
    };
    function selectMatch(item) {
      clearSearch();
      searchGroup.value = item.name;
      showSelection(item);
      status.textContent = item.fac + " · " + item.course + " курс";
    }
    function search() {
      const query = groupKey(searchGroup.value);
      results.replaceChildren();
      status.textContent = "";
      error.textContent = "";
      showSelection();
      if (!query) return;
      const found = groups.filter((x) => groupKey(x.name).includes(query));
      // A Cyrillic В is sometimes entered for the Latin B in 407B.
      const exact = found.filter((x) => groupKey(x.name) === query);
      if (!found.length && /\dВ\d{2}$/.test(query)) {
        const alternative = query.replace(/В(\d{2})$/, "Б$1");
        found.push(...groups.filter((x) => groupKey(x.name) === alternative));
      }
      if (exact.length === 1) {
        showSelection(exact[0]);
        status.textContent =
          exact[0].name +
          " · " +
          exact[0].fac +
          " · " +
          exact[0].course +
          " курс";
        return;
      }
      status.textContent = !found.length
        ? "Такой группы нет в списке МАИ. Проверь номер или выбери из списка."
        : found.length > 40
          ? "Найдено групп: " +
            found.length +
            ". Уточни номер или выбери из списка."
          : "Выбери свою группу";
      for (const item of found.slice(0, 40)) {
        const option = document.createElement("button");
        option.type = "button";
        option.textContent = item.name;
        option.onclick = () => {
          selectMatch(item);
          submit.focus();
        };
        results.append(option);
      }
    }
    searchGroup.disabled = false;
    searchGroup.oninput = search;
    const preset = new URLSearchParams(location.search).get("group");
    if (account.group)
      showSelection(
        groups.find(
          (x) => x.name === account.group && x.fac === account.faculty,
        ),
      );
    else if (preset) {
      searchGroup.value = preset;
      search();
    } else showSelection();
  } catch (err) {
    info.innerHTML =
      esc(err.message) +
      ' <button type="button" class="link" data-cloud="groups">Повторить</button>';
    selectOptions(faculty, [], "Нет списка");
  }
}
function entry(register = false) {
  showInvite = false;
  dialog.close();
  $(".toast").classList.remove("visible");
  const hasRecords = data.tasks.length || data.lessons.length || account.group;
  document.body.classList.add("signed-out");
  $("header").innerHTML = "";

  $("main").innerHTML = `<section class="entry ${register ? "register" : ""}">
 <div class="entry-art"><div class="logo">${logo}хвосты</div>
 <div class="slogan">Ты в курсе,<br>что задали?</div>
 <span class="aside-note">я тоже нет</span>
 <div class="friends"><img class="cat-friend" src="${images.nerd}" alt=""></div>
 <svg class="marks" viewBox="0 0 400 180" aria-hidden="true" stroke="#ffed78" fill="none" stroke-width="4" stroke-linecap="round"><path d="M45 87 28 81M51 71 38 55M67 65 64 48M324 33q-1-18 17-17t3 20q-6 4-6 9m-1 10v1"/></svg>
 </div>
 <div class="entry-panel">
 <button class="link auth-back" data-cloud="back">${icon("ArrowLeft", 18)} Назад</button>
 <h1>${register ? "Регистрация" : "Вход"}</h1>
 <p>${
   register
     ? hasRecords
       ? "Твои задачи и расписание перенесутся в новый аккаунт."
       : "Сохраняй задачи и расписание на всех устройствах."
     : hasRecords
       ? "Откроются данные аккаунта. Гостевые записи останутся в этом браузере."
       : "Войди, чтобы открыть свои задачи и расписание."
 }</p>
 <form data-cloud="${register ? "register" : "login"}">
 <label>Логин<input name="login" required autocomplete="username" minlength="3" maxlength="32" placeholder="${register ? "От 3 до 32 символов" : "Твой логин"}"></label>
 <label>Пароль<div class="pass"><input name="password" type="password" required autocomplete="${register ? "new" : "current"}-password" minlength="8" maxlength="128" placeholder="${register ? "От 8 символов" : "Твой пароль"}"><button type="button" data-cloud="eye" aria-label="Показать пароль">${icon("Eye", 19)}</button></div></label>
 <small class="auth-error" role="alert"></small>
 <button class="primary" type="submit">${register ? "Создать аккаунт" : "Войти"} ${icon("ArrowRight", 18)}</button>
 </form>
 <button class="link swap" data-cloud="${register ? "enter" : "signup"}">${register ? "Уже есть аккаунт? Войти" : "Зарегистрироваться"}</button>
 </div></section>`;
  window.scrollTo(0, 0);
}
async function initialize() {
  if (!hosted || location.protocol === "file:") return openLocal();
  let payload;
  try {
    payload = await requestApi("me");
  } catch {
    openLocal();
    toast("Нет связи с сервером. Открыты записи этого браузера.");
    return;
  }
  if (payload.account && !payload.account.demo) return setProfile(payload);
  openLocal(payload);
  // Cached classes are immediately usable, even if MAI is unreachable.
  if (account.group && Date.now() / 1000 - (account.updated || 0) > 21600) {
    const current = account;
    loadGuestSchedule(current)
      .catch(() => {
        if (account === current)
          account.warning =
            "Не удалось обновить расписание. Показана сохранённая копия.";
      })
      .finally(() => {
        if (localMode && !dialog.open) render();
      });
  }
}
function personalize() {
  polishViews();
  const plan = $(".plan");
  if (plan && account?.group) {
    const meta = document.createElement("button");
    meta.className = "group-link";
    meta.dataset.cloud = "pick";
    meta.innerHTML =
      icon("GraduationCap", 17) + esc(account.group) + icon("ChevronRight", 15);
    plan.querySelector(".line, .days").after(meta);
    if (account.warning)
      meta.insertAdjacentHTML(
        "afterend",
        '<small role="alert">' + esc(account.warning) + "</small>",
      );
    if (tab === "plan") {
      const dates = data.lessons
        .filter((l) => l.mai)
        .map((l) => l.date)
        .sort();
      if (dates.length && !daily(day).length) {
        const near = dates.find((d) => d >= day) || dates.at(-1);
        if (
          weekStart(near) === weekStart(day) ||
          (near === key() && plan.querySelector(".backday"))
        )
          return;
        plan
          .querySelector(".pairs")
          .insertAdjacentHTML(
            "afterbegin",
            '<button class="link near" data-a="day:' +
              near +
              '">К занятиям · ' +
              fmt(near) +
              "</button>",
          );
      }
    }
  }
}
function settings() {
  show(`<h2>${localMode ? "Настройки" : esc(account.login)}</h2><div class="settings">
  ${localMode ? "<small>Задачи и пары хранятся в этом браузере.</small>" : ""}
  ${hosted ? `<button class="account-row" data-cloud="pick">${icon("GraduationCap")}${account.group ? esc(account.group) + " · " + esc(account.faculty) : "Выбрать группу МАИ"}${icon("ChevronRight", 18)}</button>` : ""}
  <button class="account-row" data-a="sound" aria-pressed="${data.sound}">${icon(data.sound ? "Volume2" : "VolumeX")} Звук реакций · ${data.sound ? "вкл" : "выкл"}</button>
  <small class="auth-error" role="alert"></small>
  ${localMode ? (hosted ? '<button class="secondary wide" data-cloud="signup">Создать аккаунт</button>' : "") : '<button class="secondary wide" data-cloud="exit">' + icon("LogOut", 18) + "Выйти</button>"}</div>`);
}
function chooseGroup() {
  show(`<h2>Расписание МАИ</h2><form data-cloud="group">
 ${picker()}
 <small>Личные пары и задачи сохранятся.</small>
 ${account.updated ? "<small>Данные МАИ от " + new Date(account.updated * 1000).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) + "</small>" : ""}
 <small class="auth-error" role="alert"></small>
 <button class="primary" disabled>${account.group ? "Обновить расписание" : "Загрузить расписание"}</button>
 <a target="_blank" rel="noopener" class="link" href="https://mai.ru/education/studies/schedule/groups.php">Сайт МАИ ${icon("ArrowUpRight", 16)}</a></form>`);
  fillGroups(dialog.querySelector("form"));
}
let busy = false;
async function handle(route, button, values = {}) {
  if (busy) return;
  busy = true;
  const area = button.closest("dialog,.entry")?.querySelector(".auth-error");
  if (area) area.textContent = "";
  const prev = button.innerHTML;
  button.disabled = true;
  button.textContent = "Секунду…";
  try {
    await currentSave;
    if (failed) throw Error(failed);
    if (route === "group" && localMode) {
      showInvite = false;
      await loadGuestSchedule(values);
      dialog.close();
      if (tab !== "plan") day = key();
      if (tab !== "home") tab = "plan";
      render();
      toast("Расписание подключено · " + account.group);
      return;
    }
    if (route === "register") {
      values.state = personalState();
      if (account.group)
        Object.assign(values, {
          group: account.group,
          faculty: account.faculty,
        });
    }
    if (route === "group")
      Object.assign(values, { uid: account.uid, revision });
    const result = await requestApi(route, values);
    dialog.close();
    if (route === "logout") {
      openLocal();
      return;
    }
    if (route === "register") {
      // Only clear the version successfully transferred, never another tab's edits.
      try {
        if (localStorage.getItem(storage) === JSON.stringify(data))
          localStorage.removeItem(storage);
      } catch {
        /* Storage is disabled. The account is already saved. */
      }
    }
    setProfile(result, route === "group" && tab !== "home" ? "plan" : "home");
    if (route === "group") toast("Расписание подключено · " + account.group);
  } catch (e) {
    if (area) area.textContent = e.message;
    else toast(e.message);
  } finally {
    busy = false;
    button.disabled = false;
    button.innerHTML = prev;
  }
}
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!["login", "register", "group"].includes(f.dataset.cloud)) return;
  e.preventDefault();
  const values = Object.fromEntries(new FormData(f));
  if (f.elements.group && !values.group) {
    f.querySelector(".auth-error").textContent = "Выбери группу МАИ.";
    return;
  }
  delete values.searchGroup;
  handle(f.dataset.cloud, f.querySelector(".primary"), values);
});
document.addEventListener("click", (e) => {
  const button = e.target.closest("button[data-cloud]");
  if (!button || busy) return;
  switch (button.dataset.cloud) {
    case "back":
      document.body.classList.remove("signed-out");
      render();
      $(".sign-in")?.focus({ preventScroll: true });
      break;
    case "later":
      showInvite = false;
      button.closest(".sync-invite").remove();
      break;
    case "signup":
      entry(true);
      break;
    case "enter":
      entry();
      break;
    case "groups":
      fillGroups(button.closest("form"));
      break;
    case "retry":
      save();
      break;
    case "eye": {
      const input = button.previousElementSibling,
        reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.innerHTML = icon(reveal ? "EyeOff" : "Eye", 19);
      button.setAttribute(
        "aria-label",
        reveal ? "Скрыть пароль" : "Показать пароль",
      );
      break;
    }
    case "pick":
      chooseGroup();
      break;
    case "exit":
      handle("logout", button);
      break;
  }
});
function navDrawing(k) {
  const symbols = {
    home: '<path d="M3 9 12 2l9 7v11H3Z" fill="#abb8ff"/><path d="M8 11v2m8-2v2m-6 3q2 2 4 0"/>',
    tasks:
      '<rect x="4" y="4" width="16" height="18" rx="3" fill="#ffdc68"/><rect x="9" y="2" width="6" height="4" rx="1" fill="#fff"/><path d="m8 13 3 3 5-6"/>',
    plan: '<rect x="2" y="4" width="20" height="17" rx="4" fill="white"/><path fill="#ff908b" d="M2 10V8q0-4 4-4h12q4 0 4 4v2Z"/><path d="M7 2v4m10-4v4M7 14h1m4 0h1m4 0h.1M7 17h1m4 0h1"/>',
    memes:
      '<path d="M4 10V3l5 3q3-1 6 0l5-3v7c7 15-23 15-16 0Z" fill="#ffbd75"/><path d="M8 10v2m8-2v2m-6 3q2 2 4 0M1 14h3m16 0h3"/>',
    stats: '<path d="M3 21v-8h5v8ZM10 21V8h5v13Zm7 0V3h5v18Z" fill="#71dab5"/>',
  };
  return (
    '<svg class="icon" viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="#212237" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    symbols[k] +
    "</svg>"
  );
}
