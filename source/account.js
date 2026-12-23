const originals = { ...images };
const baseArt = { ...art };
const dogSwap = {
  nerd: "max",
  panic: "shock",
  six: "paws",
  cool: "grad",
  wake: "alarm",
  coffee: "latte",
  pasta: "lunch",
  escape: "sunset",
  cry: "latte",
  rest: "sunset",
};
let account = null,
  revision = 0,
  groups = null,
  currentSave = Promise.resolve(),
  saving = 0,
  failed = null,
  localMode = !hosted;
function selectArt() {
  const dog = data.pet === "dog";
  document.body.classList.toggle("dog", dog);
  if (document.body.dataset.pet !== data.pet) {
    document.body.dataset.pet = data.pet;
    try {
      localStorage.setItem("hvosty-loader", data.pet);
    } catch (e) {
      console.warn("Не удалось запомнить персонажа заставки", e);
    }
  }
  for (const [name, alt] of Object.entries(dogSwap))
    images[name] = originals[dog ? alt : name];
  art.cool = dog
    ? ["Зачётный пёс", baseArt.cool[1], "Хороший мальчик закрыл плохой долг."]
    : baseArt.cool;
  art.rest = dog
    ? ["Макс, иди гулять", baseArt.rest[1], "Всё сдал. Макс, иди гулять."]
    : baseArt.rest;
}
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
function setProfile(payload) {
  account = payload.account;
  shelfMode = "all";
  selectedSubject = "";
  revision = payload.revision;
  data = payload.state;
  data.lessons.push(...payload.lessons);
  localMode = false;
  failed = null;
  document.body.classList.remove("signed-out");
  tab = "home";
  filter = "todo";
  day = key();
  reactionIndex.clear();
  if (!data.introDone && !guide) {
    startGuide(account.demo ? 1 : 3);
    return;
  }
  render();
  window.scrollTo(0, 0);
}
function openLocal() {
  localMode = true;
  account = null;
  data = readLocal() || fresh();
  data.pet ??= "cat";
  document.body.classList.remove("signed-out");
  tab = "home";
  day = key();
  filter = "todo";
  if (!storageError) save();
  if (!data.introDone && !hosted) {
    startGuide(1);
    return;
  }
  render();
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
  const snapshot = JSON.parse(
    JSON.stringify({ ...data, lessons: data.lessons.filter((l) => !l.mai) }),
  );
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
function petPicker(current = "cat") {
  return (
    '<fieldset class="pets"><legend>Кто с тобой учится?</legend>' +
    [
      ["cat", "nerd", petNames.cat],
      ["dog", "max", petNames.dog],
    ]
      .map(
        ([value, k, name]) =>
          `<label><input type="radio" name="pet" value="${value}" ${value === current ? "checked" : ""}><span><img src="${originals[k]}" alt="">${name}${icon("CircleCheck", 18)}</span></label>`,
      )
      .join("") +
    "</fieldset>"
  );
}
function picker() {
  return '<div class="choose-group"><label>Институт<select name="faculty" required disabled><option value="">Загружаем институты…</option></select></label><div class="course-group"><label>Курс<select name="course" required disabled></select></label><label>Группа<select name="group" required disabled></select></label></div><small class="group-info"></small></div>';
}
function selectOptions(sel, names, placeholder, current) {
  sel.replaceChildren(new Option(placeholder, ""));
  names.forEach((t) => sel.add(new Option(t, t)));
  sel.disabled = !names.length;
  if (names.includes(current)) sel.value = current;
}
async function fillGroups(form) {
  const { faculty, course, group } = form.elements,
    info = form.querySelector(".group-info");
  try {
    if (!groups) {
      const response = await requestApi("groups");
      groups = response.groups;
      if (response.warning) info.textContent = response.warning;
    }
    if (!form.isConnected) return;
    const unique = (arr, k) =>
      [...new Set(arr.map((x) => x[k]))].sort((a, b) =>
        a.localeCompare(b, "ru", { numeric: true }),
      );
    selectOptions(
      faculty,
      unique(groups, "fac"),
      "Выбери институт",
      account?.faculty,
    );
    const matches = () => groups.filter((x) => x.fac === faculty.value);
    function chooseCourse() {
      selectOptions(
        group,
        unique(
          matches().filter((x) => x.course === course.value),
          "name",
        ),
        "Выбери группу",
        account?.group,
      );
    }
    function chooseFaculty() {
      selectOptions(
        course,
        unique(matches(), "course"),
        "Курс",
        matches().find((x) => x.name === account?.group)?.course,
      );
      chooseCourse();
    }
    faculty.onchange = chooseFaculty;
    course.onchange = chooseCourse;
    chooseFaculty();
  } catch (err) {
    info.innerHTML =
      esc(err.message) +
      ' <button type="button" class="link" data-cloud="groups">Повторить</button>';
    selectOptions(faculty, [], "Нет списка");
  }
}
function entry(register = false, notice = "") {
  data = null;
  account = null;
  document.body.classList.add("signed-out");
  $("header").innerHTML = "";
  const hasLocal = readLocal();
  $("main").innerHTML = `<section class="entry ${register ? "register" : ""}">
 <div class="entry-art"><div class="logo">${logo}хвосты</div>
 <div class="slogan">Ты в курсе,<br>что задали?</div>
 <span class="aside-note">я тоже нет</span>
 <div class="friends"><img class="dog-friend" src="${originals.max}" alt=""><img class="cat-friend" src="${originals.nerd}" alt=""></div>
 <svg class="marks" viewBox="0 0 400 180" aria-hidden="true" stroke="#ffed78" fill="none" stroke-width="4" stroke-linecap="round"><path d="M45 87 28 81M51 71 38 55M67 65 64 48M324 33q-1-18 17-17t3 20q-6 4-6 9m-1 10v1"/></svg>
 </div>
 <div class="entry-panel">
 <h1>${register ? "Регистрация" : "Вход"}</h1>
 <p>${register ? "Придумай свой логин и пароль для «Хвостов»." : "Расписание МАИ, задания и мемы."}</p>
 ${
   !register
     ? `<button data-cloud="demo" class="demo-action">${icon("PawPrint", 21)} Войти в демо ${icon("ArrowUpRight", 20)}</button><small class="demohint">Без регистрации · Примеры можно сбросить</small>
 <div class="or">или войди по логину</div>`
     : ""
 }
 <form data-cloud="${register ? "register" : "login"}">
 <label>Логин<input name="login" required autocomplete="username" minlength="3" maxlength="32" placeholder="${register ? "От 3 до 32 символов" : "Твой логин"}"></label>
 <label>Пароль<div class="pass"><input name="password" type="password" required autocomplete="${register ? "new" : "current"}-password" minlength="8" maxlength="128" placeholder="${register ? "От 8 символов" : "Твой пароль"}"><button type="button" data-cloud="eye" aria-label="Показать пароль">${icon("Eye", 19)}</button></div></label>
 ${register ? picker() + petPicker() : ""}
 <small class="auth-error" role="alert">${esc(notice)}</small>
 <button class="primary" type="submit">${register ? "Создать аккаунт" : "Войти"} ${icon("ArrowRight", 18)}</button>
 </form>
 <button class="link swap" data-cloud="${register ? "enter" : "signup"}">${register ? "Уже есть аккаунт? Войти" : "Зарегистрироваться"}</button>
 ${hasLocal && !register ? '<button class="local-action" data-cloud="local">Открыть мои данные на этом устройстве</button>' : ""}
 </div></section>`;
  if (register) fillGroups($(".entry form"));
  window.scrollTo(0, 0);
}
async function initialize() {
  if (!hosted || location.protocol === "file:") {
    openLocal();
    return;
  }
  try {
    const payload = await requestApi("me");
    if (payload.account) setProfile(payload);
    else entry();
  } catch (e) {
    entry(false, e.message);
  }
}
function personalize() {
  polishViews();
  const plan = $(".plan");
  if (plan && account && tab === "plan") {
    const meta = document.createElement("button");
    meta.className = "group-link";
    meta.dataset.cloud = "pick";
    meta.innerHTML =
      icon("GraduationCap", 17) +
      (account.group ? esc(account.group) : "Подключить расписание МАИ") +
      icon("ChevronRight", 15);
    plan.querySelector(".line").after(meta);
    if (account.warning)
      meta.insertAdjacentHTML(
        "afterend",
        '<small role="alert">' + esc(account.warning) + "</small>",
      );
    if (account.group && tab === "plan") {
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
  if (localMode) {
    offlineSettings();
    addReplay();
    dialog
      .querySelector(".settings")
      .insertAdjacentHTML("afterbegin", petPicker(data.pet));
    if (hosted)
      dialog
        .querySelector(".settings")
        .insertAdjacentHTML(
          "beforeend",
          '<button class="secondary wide" data-cloud="exit">К экрану входа</button>',
        );
    return;
  }
  show(`<h2>${account.demo ? "Демо-аккаунт" : esc(account.login)}</h2><div class="settings">
 ${account.demo ? "<small>У тебя своя копия демо. При выходе или через сутки она исчезнет.</small>" : ""}
 ${petPicker(data.pet)}
 <button class="account-row" data-cloud="pick">${icon("GraduationCap")}${account.group ? esc(account.group) + " · " + esc(account.faculty) : "Подключить расписание МАИ"}${icon("ChevronRight", 18)}</button>
 <button class="account-row" data-a="sound" aria-pressed="${data.sound}">${icon(data.sound ? "Volume2" : "VolumeX")} Звук реакций · ${data.sound ? "вкл" : "выкл"}</button>
 ${account.demo ? '<button class="account-row" data-cloud="reset">' + icon("RotateCcw") + "Сбросить демо</button>" : ""}
 <small class="auth-error" role="alert"></small>
 <button class="secondary wide" data-cloud="exit">${icon("LogOut", 18)}Выйти</button></div>`);
  addReplay();
}
function chooseGroup() {
  show(`<h2>Расписание МАИ</h2><form data-cloud="group">
 ${picker()}
 <small>${account.group ? "Личные пары и задания останутся. Обновляется только расписание МАИ." : "Расписание группы заменит примеры пар. Твои записи останутся."}</small>
 ${account.updated ? "<small>Данные МАИ от " + new Date(account.updated * 1000).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) + "</small>" : ""}
 <small class="auth-error" role="alert"></small>
 <button class="primary">${account.group ? "Обновить расписание" : "Подключить группу"}</button>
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
    if (route === "demo") values = { state: { ...fresh(), pet: "cat" } };
    if (route === "group" || route === "reset")
      Object.assign(values, { uid: account.uid, revision });
    const result = await requestApi(route, values);
    dialog.close();
    if (route === "logout") {
      entry();
      return;
    }
    setProfile(result);
    if (route === "group") {
      tab = "plan";
      render();
      toast("Расписание подключено · " + account.group);
    }
  } catch (e) {
    if (area) area.textContent = e.message;
    else toast(e.message);
  } finally {
    busy = false;
    button.disabled = false;
    button.innerHTML = prev;
  }
}
document.addEventListener("change", (e) => {
  if (e.target.matches("dialog input[name=pet]")) {
    data.pet = e.target.value;
    save();
    render();
  }
});
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!["login", "register", "group"].includes(f.dataset.cloud)) return;
  e.preventDefault();
  const values = Object.fromEntries(new FormData(f));
  if (f.elements.group && !values.group) {
    f.querySelector(".auth-error").textContent = "Выбери группу МАИ.";
    return;
  }
  handle(f.dataset.cloud, f.querySelector(".primary"), values);
});
document.addEventListener("click", (e) => {
  const button = e.target.closest("button[data-cloud]");
  if (!button || busy) return;
  switch (button.dataset.cloud) {
    case "demo":
      handle("demo", button);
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
    case "local":
      openLocal();
      break;
    case "pick":
      chooseGroup();
      break;
    case "reset":
      show(
        '<h2>Начать заново?</h2><p>Задания и пары демо вернутся к исходным. Личные аккаунты не изменятся.</p><small class="auth-error" role="alert"></small><div class="actions"><button class="secondary" data-a="back">Отмена</button><button class="primary danger" data-cloud="resetOK">Сбросить демо</button></div>',
      );
      break;
    case "resetOK":
      handle("reset", button, { state: { ...fresh(), pet: data.pet } });
      break;
    case "exit":
      if (localMode) {
        dialog.close();
        entry();
      } else handle("logout", button);
      break;
  }
});
function navDrawing(k) {
  if (k === "memes" && data.pet === "dog")
    return '<svg class="icon" viewBox="0 0 24 24" width="21" height="21" stroke="#212237" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none"><path fill="#df965e" d="M4 13 3 2l6 4q3-1 6 0l6-4-1 11q0 8-8 8t-8-8Z"/><path d="M8 10v1m8-1v1M9 15h6l-3 3Z" fill="#212237"/></svg>';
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
