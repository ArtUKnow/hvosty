// MAI reassigns sequential IDs after inserts. Compare the actual class details.
function scheduleChanges(before, after, changed) {
  const events = [];
  const upcoming = (rows) => rows.filter((l) => l.date >= key());
  const old = upcoming(before),
    next = upcoming(after);
  function event(kind, lesson, detail) {
    events.push({
      kind,
      changed,
      date: lesson.date,
      body: lesson.subject + " · " + detail,
    });
  }
  const time = (l) => l.time + "–" + l.end;
  const slot = (l) => fmt(l.date) + ", " + time(l);
  const title = (a, b) => a.subject === b.subject && a.type === b.type;
  const same = (a, b) => title(a, b) && a.date === b.date && a.time === b.time;
  function match(test, unique) {
    for (let i = next.length - 1; i >= 0; i--) {
      const current = next[i];
      const j = old.findIndex((l) => test(l, current));
      if (j === -1) continue;
      const former = old[j];
      if (
        unique &&
        (old.filter((l) => test(l, current)).length !== 1 ||
          next.filter((l) => test(former, l)).length !== 1)
      )
        continue;
      old.splice(j, 1);
      next.splice(i, 1);
      const edits = [];
      if (former.date !== current.date || time(former) !== time(current))
        edits.push(slot(former) + " → " + slot(current));
      if (former.room !== current.room)
        edits.push(former.room + " → " + current.room);
      if ((former.teacher || "") !== (current.teacher || ""))
        edits.push(
          (former.teacher || "Преподаватель не указан") +
            " → " +
            (current.teacher || "Преподаватель не указан"),
        );
      if (edits.length) {
        const moved =
          former.date !== current.date || time(former) !== time(current);
        event(
          moved ? "move" : former.room !== current.room ? "room" : "teacher",
          current,
          (moved ? "" : slot(current) + " · ") + edits.join(" · "),
        );
      }
    }
  }
  match(
    (a, b) =>
      same(a, b) &&
      a.end === b.end &&
      a.room === b.room &&
      a.teacher === b.teacher,
  );
  match(same, true);
  match((a, b) => title(a, b) && a.date === b.date, true);
  match(
    (a, b) =>
      title(a, b) &&
      a.teacher === b.teacher &&
      a.room === b.room &&
      Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= 7 * 86400000,
    true,
  );
  for (const l of old) event("removed", l, slot(l));
  for (const l of next) event("added", l, slot(l) + " · " + l.room);
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

let bulletin = {},
  pendingLink,
  checkingNews = false;
let timetableNews = { items: [] },
  newsFailure = "",
  scheduleStorageProblem = false;
const newsKey = () => storage + "-changes-" + account.uid;

function persistChanges() {
  if (localMode) {
    if (account?.group) account.changes = timetableNews;
    return;
  }
  try {
    localStorage.setItem(newsKey(), JSON.stringify(timetableNews));
  } catch {
    scheduleStorageProblem = true;
  }
}

function trackSchedule(previous) {
  timetableNews = { items: [] };
  scheduleStorageProblem = false;
  if (!account?.group) return;
  if (!localMode) {
    try {
      previous = JSON.parse(localStorage.getItem(newsKey()));
    } catch {
      scheduleStorageProblem = true;
    }
  }
  if (previous?.group === account.group && Array.isArray(previous.items))
    timetableNews = previous;
  if (account.warning) {
    if (localMode && timetableNews.group === account.group) {
      account.changes = { ...timetableNews, rows: undefined };
    }
    return;
  }
  const rows = data.lessons.filter((l) => l.mai);
  if (!rows.length) return;
  const former = localMode ? previous?.rows : timetableNews.rows;
  const changed = account.updated || Math.floor(Date.now() / 1000);
  const fresh =
    timetableNews.group === account.group && Array.isArray(former)
      ? scheduleChanges(former, rows, changed)
      : [];
  timetableNews = {
    group: account.group,
    rows: localMode ? undefined : rows,
    items: [...fresh, ...timetableNews.items]
      .filter((item) => item.date >= key())
      .slice(0, 40),
    seen: timetableNews.seen || 0,
  };
  persistChanges();
}

function beginNews() {
  bulletin = {};
  pendingLink = null;
  newsFailure = "";
  checkingNews = false;
  trackSchedule(account?.changes);
  if (!localMode) fetchNews();
}

const newsLabels = {
  move: "Перенос пары",
  room: "Аудитория",
  cancel: "Отмена занятия",
  due: "Срок сдачи",
  class: "Занятие",
  teacher: "Замена преподавателя",
  added: "Новая пара",
  removed: "Пара исчезла из расписания",
};
const newsIcon = {
  move: "Clock3",
  room: "MapPin",
  cancel: "CalendarDays",
  due: "NotebookPen",
  teacher: "GraduationCap",
  added: "CalendarPlus",
  removed: "CalendarDays",
};
function allNews() {
  return [...(bulletin.items || []), ...timetableNews.items].sort(
    (a, b) => b.changed - a.changed,
  );
}
function unread(item) {
  return item.date
    ? item.changed > (timetableNews.seen || 0)
    : item.id > (bulletin.seen || 0);
}
const keksScenes = {
  fire: ["Почти", "готово", "Кекс печатает, пока за ним всё горит"],
  clock: ["Я уже", "вышел!", "Кекс мчится с будильником"],
  sleep: ["Ещё пять", "минуточек", "Кекс закутался в одеяло"],
  map: ["А вы", "все где?", "Кекс потерялся с картой в лапах"],
  press: ["Что там", "по парам?", "Кекс в очках у микрофона"],
};
const newsScene = (kind) =>
  ({
    due: "fire",
    move: "clock",
    cancel: "sleep",
    room: "map",
  })[kind] || "press";

function pressCaption(item) {
  if (item?.lessonType === "Экзамен") return ["В смысле", "экзамен?"];
  if (item?.lessonType === "Пересдача") return ["Второй", "шанс!"];
  if (item?.lessonType === "ЛР") return ["Опять", "лаба?"];
  if (item?.source === "Telegram") return ["В чате", "пишут…"];
  return keksScenes.press;
}

function keksBanner(scene, item) {
  const [first, second] =
    scene === "press" ? pressCaption(item) : keksScenes[scene];
  const alt = keksScenes[scene][2];
  return `<span class="keks-banner" data-scene="${scene}">
    <img alt="${alt}" src="${images["banner" + scene]}" width="920" height="368">
    <span class="keks-caption">${first}<span>${second}</span></span>
  </span>`;
}

function newsRow(item, banner) {
  const date = new Date(item.changed * 1000);
  const source = item.date ? "МАИ" : "Telegram";
  const stamp =
    when(key(date)) +
    " в " +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes());
  const label = newsLabels[item.kind];
  const action = item.date
    ? `<button class="link" data-news-day="${esc(item.date)}">Показать день ${icon("ArrowRight", 16)}</button>`
    : item.url
      ? `<a class="link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Открыть в Telegram ${icon("ArrowUpRight", 16)}</a>`
      : "";
  const inner = `${banner}<span class="news-meta">${unread(item) ? '<span class="fresh" aria-label="Новое"></span>' : ""}${source} · ${stamp}</span>
    <strong>${icon(newsIcon[item.kind] || "CalendarDays", 17)}${esc(label)}</strong>
    <span class="news-body">${esc(item.body)}</span>
    ${item.id ? changeInfo(item.id, true) : ""}`;
  return `<article class="news-row">${inner}${action}</article>`;
}

function homeTimetable() {
  syncChanges();
  const items = allNews();
  // Examples are replaced by actual notifications, never mixed with them.
  if (
    !items.length &&
    bulletin.stage !== "linked" &&
    (localMode || bulletin.stage === "off")
  )
    return buildTimetable(account, data.lessons);

  const lessons = calendarLessons();
  const news = items.map((item) => {
    const changed = item.id && changeNotes.get(item.id);
    const lesson = item.id && lessons.find((l) => l.noticeId === item.id);
    const date = lesson?.date || item.date || changed?.date;
    const kind = ["move", "cancel"].includes(item.kind) ? item.kind : "info";
    return {
      source: item.date ? "МАИ" : "Telegram",
      fresh: unread(item),
      scene: newsScene(item.kind),
      label: newsLabels[item.kind],
      kind,
      date: date || key(new Date(item.changed * 1000)),
      time: lesson?.time || "",
      subject:
        lesson?.subject || (item.date ? item.body.split(" · ")[0] : item.body),
      text: lesson
        ? item.body
        : item.date
          ? item.body.split(" · ").slice(1).join(" · ")
          : changed?.text || "",
      rowId: lesson?.id,
      dayLink: !!date,
    };
  });
  const today = key();
  news.sort(
    (a, b) =>
      Number(!a.dayLink) - Number(!b.dayLink) ||
      Number(a.date < today) - Number(b.date < today) ||
      byStart(a, b),
  );
  return { lessons, news };
}

function newsStatus() {
  const warning =
    newsFailure ||
    (bulletin.stage === "linked" && !bulletin.bot
      ? "Бот не на связи. Когда он подключится, лента обновится."
      : scheduleStorageProblem
        ? "Браузер не смог сохранить историю расписания."
        : "");
  return warning ? `<small role="status">${esc(warning)}</small>` : "";
}

function paintNews() {
  if (tab === "home") render();
}

async function fetchNews() {
  if (localMode || checkingNews || !account?.uid) return;
  const current = account;
  const version = JSON.stringify([bulletin, newsFailure]);
  checkingNews = true;
  try {
    const next = await requestApi("news");
    if (current !== account) return;
    if (next.uid !== current.uid)
      throw Error("Аккаунт изменился. Обнови страницу.");
    const previous = bulletin;
    if (
      previous.stage === "linked" &&
      next.stage !== "linked" &&
      dialog.open &&
      dialog.querySelector(".news-list")
    )
      dialog.close();
    bulletin = next;
    newsFailure = "";

    if (next.stage !== "start") pendingLink = null;
    if (
      dialog.open &&
      dialog.querySelector(".news-setup") &&
      (previous.stage !== next.stage ||
        previous.error !== next.error ||
        previous.bot !== next.bot)
    )
      newsSetup();
  } catch (e) {
    if (current !== account) return;
    if (/Аккаунт изменился|Срок входа/.test(e.message)) {
      bulletin = {};
    }
    newsFailure = e.message;
    if (dialog.open && dialog.querySelector(".news-setup")) newsSetup();
  } finally {
    if (current === account) {
      checkingNews = false;
      if (version !== JSON.stringify([bulletin, newsFailure])) paintNews();
    }
  }
}

function newsSetup() {
  const { stage, bot, title, error } = bulletin;
  const button = (action, text) =>
    `<button class="primary wide" data-news="${action}">${text}</button>`;
  let content;
  if (!hosted)
    content =
      "<p>Этот файл работает без сервера. Чтобы подключить Telegram, открой «Хвосты» с сервером и войди в аккаунт.</p>";
  else if (localMode)
    content =
      '<p>Войди в «Хвосты», чтобы новости чата видели только подключённые участники группы.</p><button class="primary wide" data-cloud="enter">Войти в аккаунт</button>';
  else if (stage === "linked")
    content = `<p>Подключён чат «${esc(title)}». Кекс хранит объявления за последние семь дней. Если отключишь чат, объявления исчезнут, а изменения из чата отменятся.</p>${button("unlink", "Отключить чат")}`;
  else if (!bot)
    content = `<p>${esc(newsFailure || "Бот пока не на связи. Когда он запустится, здесь появится ссылка на Telegram.")}</p>${button("retry", "Проверить ещё раз")}`;
  else if (stage === "group")
    content = `<p>Добавь <b>@${esc(bot)}</b> в чат группы, если его там ещё нет. Боту нужны права администратора, чтобы получать объявления и проверять, кто состоит в группе.</p>
    <p>В течение 10 минут отправь в группу команду со своего аккаунта.</p><code>/hvosty@${esc(bot)}</code>
    <small role="status">${esc(error || "Ждём команду из группы…")}</small>${button("copy", "Скопировать команду")}`;
  else if (pendingLink)
    content = `<p>Открой личный чат с ботом и нажми «Запустить». Затем вернись сюда, чтобы выбрать группу.</p>
    <a class="primary wide" rel="noopener noreferrer" target="_blank" href="${esc(pendingLink.url)}">Открыть Telegram ${icon("ArrowUpRight", 18)}</a>
    <small>Ссылка действует 10 минут. Не пересылай её другим людям.</small>${error ? `<small role="alert">${esc(error)}</small>` : ""}`;
  else
    content = `<p>Кекс хранит объявления семь дней и отправляет текст об изменениях пар в GigaChat. Если он найдёт одну подходящую пару, твоё расписание обновится автоматически. Любую правку можно отменить.</p>
      <p>Согласуй с группой передачу объявлений в GigaChat. Боту нужны права администратора, чтобы видеть сообщения и проверять участие в чате.</p>${button("link", stage === "start" ? "Получить новую ссылку" : "Получить ссылку")}`;
  show(
    `<h2>Чат группы</h2><div class="news-setup">${content}<small role="alert" class="news-error"></small></div>`,
  );
}

async function newsList() {
  const items = allNews();
  const shown = new Set();
  const entries = items
    .map((item, index) => {
      const scene = newsScene(item.kind);
      const banner =
        index < 6 && !shown.has(scene)
          ? keksBanner(scene, { source: item.date ? "МАИ" : "Telegram" })
          : "";
      shown.add(scene);
      return newsRow(item, banner);
    })
    .join("");
  show(`<h2>Новости</h2><div class="news-list"><button class="link" data-news="setup">${bulletin.stage === "linked" ? esc(bulletin.title) : "Подключить Telegram"} ${icon("ChevronRight", 16)}</button>
    ${entries}</div>`);
  if (!items.some(unread)) return;
  const current = account;
  const last = Math.max(0, ...items.map((i) => i.id || 0));
  if (last > (bulletin.seen || 0)) {
    await requestApi("news/read", { uid: account.uid, id: last });
    if (account !== current) return;
    bulletin.seen = last;
  }
  timetableNews.seen = Math.max(
    timetableNews.seen || 0,
    ...items.filter((i) => i.date).map((i) => i.changed),
  );
  persistChanges();
  if (localMode && account?.group) save();
  paintNews();
}

// A closed native dialog otherwise retains the last chat or one-time link in the DOM.
dialog.addEventListener("close", () => {
  if (!dialog.open && dialog.querySelector(".news-list,.news-setup"))
    dialog.replaceChildren();
});

document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-news],[data-news-day]");
  if (!button) return;
  const current = account;
  try {
    if (button.dataset.newsDay) {
      day = button.dataset.newsDay;
      weekView = false;
      dialog.close();
      dialog.replaceChildren();
      render();
      $(".plan").scrollIntoView({ block: "start" });
      $(".jump").focus({ preventScroll: true });
      return;
    }
    switch (button.dataset.news) {
      case "setup":
        newsSetup();
        return;
      case "list":
        await newsList();
        return;
      case "retry":
        await fetchNews();
        if (dialog.open) newsSetup();
        return;
      case "copy":
        await navigator.clipboard.writeText("/hvosty@" + bulletin.bot);
        button.textContent = "Команда скопирована";
        return;
      case "link":
      case "unlink": {
        button.disabled = true;
        const link = button.dataset.news === "link";
        const result = await requestApi(
          link ? "news/link" : "news/disconnect",
          { uid: account.uid },
        );
        if (current !== account) return;
        pendingLink = link ? result : null;
        bulletin = link
          ? { stage: "start", bot: result.bot, items: [] }
          : { stage: "off", bot: bulletin.bot, items: [] };

        if (dialog.open && dialog.contains(button)) {
          if (link) newsSetup();
          else dialog.close();
        }
        paintNews();
        return;
      }
    }
  } catch (error) {
    button.disabled = false;
    const label = dialog.querySelector(".news-error");
    const text =
      button.dataset.news === "copy"
        ? "Скопируй команду вручную."
        : error.message;
    if (label) label.textContent = text;
    else toast(text);
  }
});
setInterval(() => {
  if (!document.hidden && dialog.querySelector(".news-setup") && dialog.open)
    fetchNews();
}, 3500);
setInterval(() => {
  if (!document.hidden && tab === "home" && !dialog.open) fetchNews();
}, 30000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) fetchNews();
});
