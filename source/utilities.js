const utilities = (() => {
  const tools = {
    variants: {
      title: "У кого мой вариант?",
      description: "Найди ребят с тем же вариантом по списку или зачётке.",
      action: "Найти ребят",
      setup: variants,
    },
    reports: {
      title: "Какая группа уже сдала?",
      description: "Как прошли контрольные, зачёты и экзамены у других групп.",
      action: "Почитать отзывы",
      setup: reports,
    },
    windows: {
      title: "Общие окна",
      description: "Сравни расписания и выбери время для встречи.",
      action: "Найти время",
      setup: windows,
    },
    scrolls: {
      title: "Поиск в скрижалях",
      description: "Спроси о том, что обсуждали в чатах группы и потока.",
      action: "Задать вопрос",
      setup: scrolls,
    },
  };
  const art = (name) =>
    `<svg class="utility-art" aria-hidden="true" viewBox="0 0 190 162" fill="none" stroke="#212237" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">${utilityArt[name]}</svg>`;
  function gallery() {
    return `<section class="utilities">
      <h1>${navDrawing("utilities")}Полезности</h1>
      <div class="utility-grid">${Object.entries(tools)
        .map(
          ([name, tool]) => `
        <button class="utility-tile card" data-a="utility:${name}" aria-haspopup="dialog">
          ${art(name)}
          <strong>${tool.title}</strong>
          <span>${tool.description}</span>
          <b>${tool.action} ${icon("ArrowRight", 19)}</b>
        </button>`,
        )
        .join("")}</div>
    </section>`;
  }
  function open(name) {
    const tool = tools[name];
    const group = account?.group || "М8О-407Б-23";
    show(`<section class="utility-panel" data-tool="${name}">
        <h2>${art(name)}${tool.title}</h2><div class="utility-body"></div>
      </section>`);
    tool.setup(dialog.querySelector(".utility-body"), group);
  }

  // The directory stays local. Only the user's own profile is saved.
  function groups(group) {
    const peers = [group];
    const parts = group.match(/^(.*-[0-9])([0-9]{2})(.*)$/);
    if (parts) {
      for (const delta of [-1, 1, 2, -2, 3]) {
        const n = Number(parts[2]) + delta;
        if (n > 0 && n <= 99) peers.push(parts[1] + pad(n) + parts[3]);
        if (peers.length === 4) break;
      }
    } else {
      peers.push("Группа 2", "Группа 3", "Группа 4");
    }
    return peers;
  }
  function roster(group) {
    const names =
      "Алина Тимур Полина Илья Аня Мирон Саша Кирилл Настя Антон Лера Ваня Даша Артём Юля Дима Лиза Андрей Оля Даня".split(
        " ",
      );
    const lists = [
      "Алёшина Беляев Власова Громов Денисова Ершов Жукова Зорин Игнатова Котов Лебедева Макаров Никитина Орлов Павлова Романов Смирнова Титов Фомина Яковлев",
      "Антонова Быков Воронова Головин Дроздова Зуев Исаева Комаров Лукина Мельников Осипова Панов Рыбакова Серов Тимофеева Усов Хромова Чижов Шилова Юдин",
      "Абрамова Бобров Волкова Давыдов Егорова Захаров Князева Куликов Михайлова Новиков Овчинникова Петров Русакова Соколов Тихонова Ушаков Филатова Чернов Щукина Яшин",
      "Андреева Васильев Гусева Данилов Зотова Иванов Лапина Матвеев Наумова Попов Родина Сидоров Тарасова Устинов Фёдорова Харитонов Черкасова Шаров Юдина Якушев",
    ];
    return groups(group).flatMap((label, index) =>
      lists[index].split(" ").map((surname, i) => ({
        id: index * names.length + i,
        name: names[(i + 6 * index) % names.length] + " " + surname,
        groupIndex: index,
        group: label,
        position: i + 1,
        book: 230410 + [0, 165, 307, 471][index] + i * 7,
      })),
    );
  }
  const directory = roster("М8О-407Б-23");
  const shortNames = {
    анна: "аня",
    александра: "саша",
    анастасия: "настя",
    валерия: "лера",
    иван: "ваня",
    дарья: "даша",
    юлия: "юля",
    дмитрий: "дима",
    елизавета: "лиза",
    ольга: "оля",
    даниил: "даня",
    данил: "даня",
    данила: "даня",
  };
  function findStudent(fullName, group) {
    if (typeof fullName !== "string" || !fullName) return;
    const normalize = (text) =>
      text.trim().toLowerCase().replaceAll("ё", "е").split(/\s+/);
    const parts = normalize(fullName);
    const saved = account?.student;
    if (
      saved &&
      saved.group === group &&
      normalize(saved.fullName).join(" ") === parts.join(" ")
    )
      return saved;
    if (parts.length < 2 || parts.length > 3) return;
    // The directory stores given name and surname, without patronymics.
    const [first, second, third] = parts;
    const matches = directory.filter((student) => {
      if (group && student.group !== group) return false;
      const [given, family] = normalize(student.name);
      const sameName = (name) => (shortNames[name] || name) === given;
      return (
        (family === first && sameName(second)) ||
        (sameName(first) && (family === second || family === third))
      );
    });
    if (matches.length === 1) return matches[0];
  }
  function person(student, note) {
    const initials = student.name
      .split(" ")
      .map((s) => s[0])
      .join("");
    return `<span class="utility-person"><span aria-hidden="true" class="utility-initials">${initials}</span>
      <span><b>${student.name}</b><small>${esc(student.group)}</small></span>${note}</span>`;
  }

  function variants(body, group) {
    if (localMode) {
      body.innerHTML = `<p>Войди, чтобы узнать свой вариант и найти ребят с таким же заданием.</p>
        ${
          hosted && location.protocol !== "file:"
            ? `<button class="primary" data-cloud="enter">Войти ${icon("LogIn", 18)}</button>`
            : `<a class="primary variant-site" href="https://hvosty.uxuid.ru/" target="_blank" rel="noopener">Войти на сайте ${icon("ArrowUpRight", 18)}</a>`
        }`;
      return;
    }

    const lookup = (name) => findStudent(name, account.group);
    let student = lookup(data.fullName);
    const saved = data.variantProfile;
    let me =
      saved && (!saved.group || saved.group === account.group)
        ? saved
        : student;
    const rules = [
      ["Номер в списке группы", "n"],
      ["Последняя цифра зачётки", "z % 10"],
      ["Две последние цифры зачётки", "z % 100"],
      ["Сумма цифр зачётки", "s"],
      ["Зачётка по модулю", "z % k", "Модуль"],
      ["Номер в списке по модулю", "n % k", "Модуль"],
      ["Сумма цифр по модулю", "s % k", "Модуль"],
      ["По кругу от 1 до N", "(n - 1) % k + 1", "Количество вариантов"],
      ["Своя формула", ""],
    ];
    body.innerHTML = `<div class="utility-answer">
        <div class="line"><div aria-live="polite"><strong></strong><small></small></div>
          <button class="ib" aria-label="Изменить свои номера" title="Изменить свои номера" aria-controls="variant-profile" aria-expanded="false">${icon("Pencil", 18)}</button>
        </div>
        <form id="variant-profile" hidden>
          <label>ФИО<input name="fullName" ${data.fullName ? "required" : ""} autocomplete="name" maxlength="160" placeholder="Фамилия Имя Отчество"></label>
          <small role="status"></small>
          <div class="two">
            <label>№ в списке<input name="position" type="number" inputmode="numeric" min="1" max="9999" required></label>
            <label>№ зачётки<input name="book" inputmode="numeric" pattern="[0-9]{1,15}" maxlength="15"></label>
          </div>
          <div class="line"><button class="primary">Сохранить в аккаунте</button>
            <button type="button" class="link">Отмена</button></div>
        </form>
      </div>
      <label>Как определяется вариант<select name="rule">
        <option value="">Выбери способ</option>
        ${rules.map(([name], i) => `<option value="${i}">${name}</option>`).join("")}
      </select></label>
      <label hidden><span></span><input type="number" min="1" step="1" inputmode="numeric" name="divisor" value="10"></label>
      <div class="variant-formula" hidden>
        <label>Формула<input name="formula" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="160" placeholder="(n + z % 100) % 12 + 1" aria-describedby="formula-help"></label>
        <small id="formula-help"><b>n</b> — номер в списке, <b>z</b> — номер зачётки, <b>s</b> — сумма её цифр.<br>
          <b>%</b> — остаток от деления. Можно использовать +, −, *, /, ^, скобки и функции floor, ceil, round, abs.</small>
      </div>
      <small role="alert"></small>
      <div class="utility-results" aria-live="polite"></div>`;
    const profile = body.querySelector("form");
    const edit = body.querySelector(".ib");
    const rule = body.querySelector("[name=rule]");
    const divisor = body.querySelector("[name=divisor]");
    const formula = body.querySelector("[name=formula]");
    const title = body.querySelector(".utility-answer strong");
    const detail = body.querySelector(".utility-answer small");
    const error = body.querySelector("[role=alert]");
    const results = body.querySelector(".utility-results");

    const { fullName, position, book } = profile.elements;
    const hint = profile.querySelector("[role=status]");
    function previewStudent() {
      fullName.setCustomValidity(
        fullName.required && !fullName.value.trim() ? "Укажи ФИО." : "",
      );
      const found = lookup(fullName.value);
      const numbers = fullName.value === (data.fullName || "") ? me : found;
      position.value = numbers?.position ?? "";
      book.value = numbers?.book ?? "";
      hint.textContent = found
        ? `Нашли тебя в группе ${found.group}.`
        : fullName.value.trim()
          ? "Не нашли в списке. Проверь ФИО или введи номера вручную."
          : "Введи ФИО для поиска или укажи номера вручную.";
    }
    fullName.oninput = previewStudent;
    function toggleProfile() {
      profile.hidden = !profile.hidden;
      edit.setAttribute("aria-expanded", String(!profile.hidden));
      detail.hidden = !profile.hidden;
      if (profile.hidden) return edit.focus();
      fullName.value = data.fullName || "";
      previewStudent();
      fullName.focus();
    }
    edit.onclick = profile.querySelector(".link").onclick = toggleProfile;
    profile.onsubmit = (event) => {
      event.preventDefault();
      event.stopPropagation();
      data.fullName = fullName.value.trim().replace(/\s+/g, " ");
      fullName.required = !!data.fullName;
      student = lookup(data.fullName);
      me = {
        position: position.valueAsNumber,
        book: book.value,
        group: account.group,
      };
      if (
        student?.position === me.position &&
        String(student.book ?? "") === me.book
      )
        delete data.variantProfile;
      else data.variantProfile = me;
      save();
      toggleProfile();
      compute();
    };

    function variables(student) {
      return {
        n: student.position,
        z: Number(student.book),
        s: [...String(student.book)].reduce((sum, d) => sum + Number(d), 0),
      };
    }
    function compute() {
      const [, template, parameter] = rules[rule.value] || [];
      divisor.parentElement.hidden = !parameter;
      divisor.previousElementSibling.textContent = parameter || "";
      formula.closest(".variant-formula").hidden = template !== "";
      results.replaceChildren();
      error.textContent = "";
      rule.parentElement.hidden = !me;
      if (!me) {
        title.textContent = "Твой вариант";
        detail.textContent = data.fullName
          ? "В списке группы пока нет твоего номера. Его можно добавить по значку карандаша."
          : "Укажи ФИО, чтобы найти свои номера в списке.";
        return;
      }
      title.textContent = rule.value
        ? "Твой вариант"
        : `Твой вариант № ${me.position}`;
      detail.textContent =
        `№ ${me.position} в списке` +
        (me.book ? ` · Зачётка ${me.book}` : ` · ${group}`);
      if (!rule.value) return;
      const k = divisor.valueAsNumber;
      if (parameter && (!Number.isSafeInteger(k) || k < 1)) {
        error.textContent = "Введи целое число больше нуля.";
        return;
      }
      const expression = template
        ? template.replace("k", k)
        : formula.value.trim();
      if (!expression) return;
      let parsed;
      try {
        parsed = variantFormula(expression);
      } catch (e) {
        error.textContent = e.message;
        return;
      }
      const { calculate, hasVariable } = parsed;
      if (!me.book && /\b[zs]\b/i.test(expression)) {
        error.textContent =
          "Для этого расчёта нужен номер зачётки. Добавь его по значку карандаша.";
        return;
      }
      const mine = variables(me);
      const value = calculate(mine);
      if (!Number.isSafeInteger(value) || value < 0) {
        error.textContent = Number.isFinite(value)
          ? "Номер варианта должен быть целым числом не меньше нуля."
          : "Проверь деление на ноль, модуль и размер чисел.";
        return;
      }
      title.textContent = `Твой вариант № ${value}`;
      if (expression === "s")
        detail.textContent = [...String(me.book)].join(" + ") + " = " + value;
      else if (expression !== "n")
        detail.textContent =
          expression.replace(/\b[nzs]\b/gi, (key) => mine[key.toLowerCase()]) +
          " = " +
          value;
      if (!hasVariable) {
        results.innerHTML =
          "<small>Чтобы найти совпадения, замени своё число в формуле на n, z или s.</small>";
        return;
      }
      const students = student ? directory : roster(group);
      const myGroup = student?.group || group;
      const others = students.filter(
        (s) =>
          s !== student &&
          (s.group !== myGroup || s.position !== me.position) &&
          calculate(variables(s)) === value,
      );
      results.innerHTML = `<h3>Совпадения · ${others.length}</h3>
        ${others.map((s) => person(s, `<small>№ ${s.position} в списке</small>`)).join("") || "<small>У других студентов потока такого варианта нет.</small>"}`;
    }
    rule.onchange = divisor.oninput = formula.oninput = compute;
    compute();
    if (!me && !data.fullName) toggleProfile();
  }

  function reports(body, group) {
    const peers = groups(group);
    const subjects = new Map();
    const today = Date.parse(key());
    for (const l of scheduleRows()
      .filter((l) => l.mai && activeLesson(l) && l.teacher)
      .sort(
        (a, b) =>
          Math.abs(Date.parse(a.date) - today) -
          Math.abs(Date.parse(b.date) - today),
      )) {
      if (!subjects.has(l.subject)) subjects.set(l.subject, l.teacher);
    }
    if (!subjects.size) {
      subjects.set("Численные методы", "Ирина Крылова");
      subjects.set("Цифровое искусство и дизайн", "Андрей Панов");
      subjects.set("Информационный поиск", "Елена Волкова");
    }
    const courses = Array.from(subjects);
    const events = [
      [
        "Контрольная",
        1,
        1,
        0,
        [
          [
            "Лиза",
            "Дали три задачи и 45 минут. В последней нужно было объяснить ход решения.",
          ],
          [
            "Андрей",
            "На доске был пример из семинара. Советую повторить его перед парой.",
          ],
        ],
      ],
      [
        "Экзамен",
        2,
        2,
        1,
        [
          [
            "Саша",
            "В билете два вопроса. Сначала дали 20 минут на подготовку, потом отвечали устно.",
          ],
          [
            "Антон",
            "Попросили привести пример из своей работы. Хорошо, что взял её с собой.",
          ],
        ],
      ],
      [
        "Зачёт",
        3,
        3,
        2,
        [
          [
            "Даша",
            "Сначала проверили все работы за семестр. С собой нужны отчёты и зачётка.",
          ],
          [
            "Тимур",
            "Спросили, как я делал последнюю лабораторную. Показывал на ноутбуке.",
          ],
        ],
      ],
      [
        "Контрольная",
        2,
        5,
        0,
        [
          [
            "Настя",
            "У каждого свой вариант. Черновики выдали, а чистые листы нужны свои.",
          ],
          [
            "Илья",
            "Успел за всю пару. Оставьте время на проверку и оформление.",
          ],
        ],
      ],
    ];
    body.innerHTML = `<small>У преподавателей группы ${esc(group)}. События и отзывы вымышлены.</small>
      <label>Вид работы<select><option value="">Все работы</option>${[...new Set(events.map((e) => e[0]))].map((type) => `<option>${type}</option>`).join("")}</select></label>
      <div class="report-list"></div>`;
    const filter = body.querySelector("select");
    function update() {
      body.querySelector(".report-list").innerHTML = events
        .filter(([type]) => !filter.value || type === filter.value)
        .map(([type, peer, ago, course, reviews]) => {
          const [title, teacher] = courses[course % courses.length];
          return `<details class="utility-report">
          <summary><span class="report-meta"><b>${type}</b> ${when(shift(-ago))}</span>
            <strong>${esc(title)}</strong>
            <small>${esc(teacher)}</small>
            <span class="report-footer">${esc(peers[peer])}<b>${reviews.length} отзыва ${icon("ChevronRight", 16)}</b></span>
          </summary>
          ${reviews.map(([name, text]) => `<div class="utility-review"><b>${name}</b><p>${text}</p></div>`).join("")}
        </details>`;
        })
        .join("");
    }
    filter.onchange = update;
    update();
  }

  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hm = (n) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;

  function commonWindows(busy, start, end, minimum) {
    const slots = [];
    // Find gaps in the union of all busy intervals, including overlapping classes.
    let cursor = start;
    for (const [from, to] of busy.sort(([a], [b]) => a - b)) {
      if (from >= end) break;
      if (from - cursor >= minimum) slots.push([cursor, from]);
      cursor = Math.max(cursor, to);
    }
    if (end - cursor >= minimum) slots.push([cursor, end]);
    return slots;
  }
  function windows(body, group) {
    const students = roster(group);
    const chosen = new Set();
    const firstDay = new Date().getHours() >= 19 ? shift(1) : key();
    body.innerHTML = `<small>Твои пары уже учтены. Имена и расписания других студентов вымышлены.</small>
      <div class="utility-guests"><label>С кем встречаемся?<input type="search" autocomplete="off" placeholder="Имя, фамилия или группа"></label>
      <div class="utility-chosen"></div>
      <div class="utility-options" aria-label="Студенты"></div></div>
      <div class="utility-dates"><label>Начиная с<input type="date" min="${key()}" max="2099-12-24" value="${firstDay}"></label>
        <label>Длительность<select><option value="30">От 30 минут</option><option value="60">От часа</option><option value="90">От 1,5 часов</option><option value="120">От 2 часов</option></select></label></div>
      <div class="utility-slots" aria-live="polite"></div>`;
    const [search, date] = body.querySelectorAll("input");
    const duration = body.querySelector("select");
    const results = body.querySelector(".utility-slots");
    const options = body.querySelector(".utility-options");
    const chips = body.querySelector(".utility-chosen");
    const normalize = (text) =>
      text.toLowerCase().replaceAll("ё", "е").replace(/[\s-]/g, "");
    function suggest() {
      const q = normalize(search.value);
      const pool = students.filter(
        (s) => !chosen.has(s.id) && normalize(s.name + s.group).includes(q),
      );
      options.innerHTML =
        pool
          .map(
            (s) =>
              `<button data-student="${s.id}" aria-label="Добавить ${s.name}, ${esc(s.group)}">${person(s, icon("Plus", 17))}</button>`,
          )
          .join("") ||
        "<small>Никого не нашли. Попробуй другую фамилию или группу.</small>";
      options.scrollTop = 0;
    }
    function recalculate() {
      if (!chosen.size) {
        results.innerHTML =
          "<small>Добавь хотя бы одного человека, чтобы увидеть общие окна.</small>";
        return;
      }
      if (!date.value || !date.validity.valid) {
        results.innerHTML =
          "<small>Выбери сегодняшнюю или будущую дату.</small>";
        return;
      }
      const days = [];
      for (let d = date.value; days.length < 5; d = shift(1, d)) {
        if (new Date(d + "T12:00").getDay() !== 0) days.push(d);
      }
      const rows = days
        .map((d) => {
          const dayNumber = Date.parse(d) / 86400000;
          const busy = daily(d).map((l) => [minutes(l.time), minutes(l.end)]);
          // Peers from our group share its MAI classes but have their own commitments.
          for (const id of chosen) {
            const s = students[id];
            if (s.group !== group || !account?.group) {
              const offset = (dayNumber + s.groupIndex) % 4;
              const blocks = [
                [540, 630],
                [645, 735],
                [780, 870],
                [885, 975],
                [990, 1080],
              ];
              busy.push(blocks[offset], blocks[(offset + 2) % blocks.length]);
            }
            const extra = 540 + 30 * ((id * 7 + dayNumber) % 18);
            busy.push([extra, extra + 60]);
          }
          const current = new Date();
          const from =
            d === key(current)
              ? Math.max(540, current.getHours() * 60 + current.getMinutes())
              : 540;
          const slots = commonWindows(
            busy,
            from,
            19 * 60,
            Number(duration.value),
          );
          if (!slots.length) return "";
          return `<div class="utility-day"><b>${fmt(d, { weekday: "short", day: "numeric", month: "short" })}</b>
          <div>${slots.map(([a, b]) => `<span>${hm(a)}–${hm(b)}</span>`).join("")}</div></div>`;
        })
        .join("");
      results.innerHTML = `<h3>Общие окна</h3><small>5 учебных дней с 09:00 до 19:00, кроме воскресенья</small>
        ${rows || "<p>Общих окон нет. Попробуй сократить встречу или выбрать другие даты.</p>"}`;
    }
    function toggle(e) {
      const button = e.target.closest("button[data-student]");
      if (!button) return;
      const id = Number(button.dataset.student);
      if (!chosen.delete(id)) chosen.add(id);
      chips.innerHTML = [...chosen]
        .map(
          (i) =>
            `<button data-student="${i}" aria-label="Убрать ${students[i].name}">${students[i].name}${icon("X", 15)}</button>`,
        )
        .join("");
      search.value = "";
      suggest();
      recalculate();
      if (e.detail === 0) search.focus();
    }
    chips.onclick = options.onclick = toggle;
    search.oninput = suggest;
    date.onchange = duration.onchange = recalculate;
    suggest();
    recalculate();
  }

  // Search a local archive until a model and actual chat access are available.
  const archive = [
    {
      topic: /распечат|печата|принтер|ксеро|копицентр/,
      hint: "Где распечатать отчёт?",
      answer:
        "В чате советовали копицентр на первом этаже ГУКа, рядом с гардеробом. Файл можно принести на флешке.",
      message:
        "Печатала в ГУКе на первом, около гардероба. С флешки всё открыли.",
      stream: true,
      age: 3,
    },
    {
      topic: /тпп|параллел/,
      hint: "Что взять на защиту по ТПП?",
      answer:
        "Возьми ноутбук с исходниками и отчёт в PDF. На защите попросят запустить программу и объяснить результаты замеров.",
      message:
        "Народ, на ТПП показываем запуск на своём ноуте и объясняем замеры. Отчёт можно в PDF, распечатывать не нужно.",
      age: 1,
    },
    {
      topic: /дизайн|макет|фигм|figma|портфолио|дедлайн/,
      hint: "Как сдавать дизайн?",
      answer:
        "Пришли старосте ссылку на макет и презентацию в PDF до пятницы, 18:00. Проверь доступ по ссылке.",
      message:
        "По дизайну до 18:00 в пятницу жду в личку PDF презентации и ссылку на Figma. Откройте просмотр всем по ссылке!",
      age: 2,
    },
    {
      topic: /вариант|зач[её]тк/,
      answer:
        "Для первой работы по численным методам берут номер в списке группы. В «Полезностях» можно найти ребят с тем же вариантом.",
      message:
        "На первую по численным берём свой номер по списку группы, зачётка не нужна.",
      age: 4,
    },
    {
      topic: /числен|числак/,
      answer:
        "В билете по численным методам два вопроса и задача. На подготовку отводят 30 минут.",
      message:
        "Уточнили про экзамен по численным. Два теоретических, одна задача, на подготовку полчаса. На пересдаче тот же формат.",
      stream: true,
      age: 5,
    },
    {
      topic: /инфопоиск|информационн.{1,5} поиск|поисков/,
      answer:
        "Загрузи ноутбук и отчёт в папку своей группы в курсе «Информационный поиск». В имени файла укажи фамилию и номер работы.",
      message:
        "По инфопоиску в курсе появились папки по группам. Кидайте туда ноутбук и отчёт, файлы называйте Фамилия_номер.",
      stream: true,
      age: 2,
    },
    {
      topic: /справк|деканат/,
      answer:
        "В чате писали, что справку об обучении можно заказать в личном кабинете и забрать в деканате.",
      message:
        "Справку об обучении заказывал в личном кабинете, получил в деканате на следующий день.",
      age: 6,
    },
  ];
  function scrolls(body, group) {
    body.innerHTML = `<small>Ответы из примеров переписки. Вопросы остаются в этом окне.</small>
      <div class="scroll-log" role="log" aria-label="Переписка">
        <p>Что ищем в чатах группы и потока?</p>
      </div>
      <div class="scroll-hints">${archive
        .filter((item) => item.hint)
        .map((item) => `<button>${item.hint}</button>`)
        .join("")}</div>
      <form class="scroll-question"><input aria-label="Вопрос" placeholder="Напиши вопрос…" maxlength="500" required autocomplete="off">
        <button class="primary" aria-label="Отправить" disabled>${icon("Send", 20)}</button>
      </form>`;
    const log = body.querySelector(".scroll-log");
    const input = body.querySelector("input");
    const send = body.querySelector(".primary");
    function ask(question) {
      if (!question) return;
      const text = question.toLowerCase();
      const item = archive.find((a) => a.topic.test(text));
      const reply = item
        ? `<p>${item.answer}</p>
         <details><summary>${item.stream ? "Чат потока" : "Чат " + esc(group)} · ${when(shift(-item.age))}</summary>
         <blockquote>${item.message}</blockquote></details>`
        : "<p>Не нашёл ответа в примерах переписки. Можно спросить про защиту по ТПП, макет по дизайну или печать отчёта.</p>";
      log.insertAdjacentHTML(
        "beforeend",
        `<p class="scroll-mine">${esc(question)}</p><div class="scroll-reply">${reply}</div>`,
      );
      body.querySelector(".scroll-hints").hidden = true;
      input.value = "";
      send.disabled = true;
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
    body.querySelector(".scroll-hints").onclick = (e) => {
      if (e.target.matches("button")) ask(e.target.textContent);
    };
    input.oninput = () => {
      send.disabled = !input.value.trim();
    };
    body.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      e.stopPropagation();
      ask(input.value.trim());
    };
  }
  return { gallery, open, findStudent };
})();
