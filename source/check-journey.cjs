const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = process.argv[2] || "http://127.0.0.1:18548/";
const output = process.argv[3];
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const errors = [];
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    // Fix the timetable date so the stream announcements are reproducible.
    await p.clock.setFixedTime(new Date(2026, 11, 24, 11, 0));
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(20000);
    const open = () => p.goto(url, { timeout: 45000 });
    const click = (s) => p.locator(s).first().click(),
      a = (name) => click('[data-a="' + name + '"]');
    const sync = async () => {
      await p.waitForFunction(() => !saving);
      assert.equal(await p.evaluate(() => failed), null);
    };
    const shot = async (n) => {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(100);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        n,
      );
      if (output)
        await p.screenshot({ path: output + "/" + n + ".png", fullPage: true });
      if (process.env.AXE) {
        if (!(await p.evaluate(() => !!window.axe)))
          await p.addScriptTag({ path: process.env.AXE });
        const issues = await p.evaluate(async () =>
          (
            await axe.run(document, {
              runOnly: {
                type: "rule",
                values: [
                  "color-contrast",
                  "button-name",
                  "label",
                  "target-size",
                  "aria-dialog-name",
                ],
              },
            })
          ).violations.map((v) => [
            v.id,
            v.nodes.slice(0, 3).map((n) => n.target + " " + n.failureSummary),
          ]),
        );
        console.log(n, JSON.stringify(issues));
      }
    };
    await open();
    await p.waitForSelector(".start-plan");
    assert.equal(await p.locator(".news,.group-switch").count(), 0);
    await p.waitForSelector("#boot", { state: "detached" });
    assert.equal(await p.locator(".entry,.lesson,.task,.banner").count(), 0);
    await click(".sign-in");
    await shot("login");
    await click("[data-cloud=signup]");
    assert.equal(await p.locator(".register input").count(), 3);
    assert(await p.isVisible(".register [name=fullName]:required"));
    await p.waitForSelector(".register [name=faculty]:enabled");
    assert.equal(await p.locator(".register select:required").count(), 3);
    assert(await p.isDisabled(".register .primary"));
    await shot("register");
    await click("[data-cloud=enter]");
    await click(".auth-back");
    await p.waitForSelector(".home-grid");
    assert.equal(await p.locator("[data-guide], [name=pet]").count(), 0);
    assert.equal(await p.evaluate(() => account.group), undefined);
    const homeColumns = () =>
      p.locator(".plan, .start-tasks").evaluateAll((cards) =>
        cards.map((el) => {
          const { x, width } = el.getBoundingClientRect();
          return { x, width };
        }),
      );
    const emptyColumns = new Map();
    for (const [width, height] of [
      [320, 568],
      [361, 780],
      [375, 812],
      [375, 844],
      [390, 832],
      [390, 844],
      [521, 780],
      [768, 780],
      [768, 844],
      [820, 900],
      [1280, 900],
      [1440, 900],
      [1728, 960],
    ]) {
      await p.setViewportSize({ width, height });
      await shot("home-" + width + (height === 780 ? "-short" : ""));
      assert.equal(
        await p.locator(".blank-agenda .slot:visible").count(),
        width === 320 ? 2 : 3,
      );
      assert.equal(
        await p
          .locator(".plan h2")
          .evaluate(
            (el) =>
              el.clientHeight < 1.6 * parseFloat(getComputedStyle(el).fontSize),
          ),
        true,
      );
      for (const selector of ["b", ".time-separator", "small"]) {
        const positions = await p
          .locator(".slot:visible .time " + selector)
          .evaluateAll((cells) =>
            cells.map((cell) => cell.getBoundingClientRect().x),
          );
        assert(
          Math.max(...positions) - Math.min(...positions) < 1,
          "time columns line up",
        );
      }
      const hint = p.locator(".task-hint");
      assert.equal(
        await hint.locator("strong").isVisible(),
        width > 800 || height >= 780,
      );
      assert.equal(
        await hint.locator("p").isVisible(),
        width > 800 || height >= 832,
      );
      const background = (el) => getComputedStyle(el).backgroundColor;
      assert.equal(
        await hint.evaluate(background),
        await p.locator(".plan .days").evaluate(background),
      );
      const cat = await p.locator(".start-tasks .start-cat").boundingBox();
      const addTask = await p.locator(".start-tasks .primary").boundingBox();
      assert(
        cat.x >= addTask.x + addTask.width || cat.y + cat.height <= addTask.y,
        "cat does not cover the task action",
      );
      const schedule = await p.locator(".plan").boundingBox();
      const tasks = await p.locator(".start-tasks").boundingBox();
      assert(width > 800 ? schedule.x < tasks.x : schedule.y < tasks.y);
      const pick = await p.locator(".plan .group-link").boundingBox();
      const visualStyle = (locator) =>
        p.locator(locator).evaluate((el) => {
          const style = getComputedStyle(el);
          return [
            style.backgroundColor,
            style.color,
            style.borderRadius,
            style.font,
            style.gap,
          ];
        });
      assert.deepEqual(
        await visualStyle(".plan .group-link"),
        await visualStyle(".start-tasks .primary"),
      );
      assert.equal(addTask.width, pick.width);
      assert.equal(addTask.height, pick.height);
      assert(pick.height >= 48);
      if (width <= 800) {
        const nav = await p.locator("nav").boundingBox();
        assert.equal(addTask.x, pick.x);
        assert(
          addTask.y + addTask.height <= nav.y,
          "task action should be above navigation",
        );
      } else {
        const center = (box) => box.x + box.width / 2;
        assert(Math.abs(center(pick) - center(schedule)) < 1);
        assert(Math.abs(center(addTask) - center(tasks)) < 1);
        assert.equal(tasks.y, schedule.y);
        assert(tasks.width < schedule.width);
        if (width >= 1440) {
          assert(Math.abs(center(schedule) - width / 2) < 1);
          assert.equal(tasks.width, 320);
          assert.equal(tasks.x - schedule.x - schedule.width, 24);
        }
        emptyColumns.set(width, await homeColumns());
        const title = await p.locator(".start-tasks h2").boundingBox();
        const panel = await hint.boundingBox();
        const above = panel.y - title.y - title.height;
        const below = addTask.y - panel.y - panel.height;
        assert(Math.abs(above - below) < 1, "task hint centered vertically");
      }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    assert.deepEqual(await p.locator("nav .nav-label").allTextContents(), [
      "Главная",
      "Задачи",
      "Полезности",
      "Итоги",
      "Ачивки",
    ]);
    assert.equal(await p.locator(".plan .start-cat").count(), 0);
    assert.deepEqual(await p.locator(".slot .time").allTextContents(), [
      "09:00–10:30",
      "10:45–12:15",
      "13:00–14:30",
    ]);
    assert.equal(await p.evaluate(() => data.lessons.length), 0);
    assert.equal(await p.locator(".plan .days button").count(), 7);
    assert.equal(await p.locator(".days .free-day").count(), 0);
    assert.equal(
      await p.locator(".plan [data-a=newpair], .day-heading").count(),
      0,
    );
    const calendarY = (await p.locator(".days").boundingBox()).y;
    const chosen = p.locator(".days [aria-pressed=true]");
    const today = p.locator(".days [aria-current=date]");
    const backToday = p.locator(".date-controls [data-a=today]");
    assert.equal(await backToday.count(), 0);
    const backgroundOf = (button) =>
      button.evaluate((el) => getComputedStyle(el).backgroundColor);
    const blue = "rgb(23, 70, 186)";
    assert.equal(await backgroundOf(today), blue);
    await click(".days button:not(.today)");
    assert.equal(await backToday.innerText(), "Сегодня");
    assert.equal(await p.locator(".days .chosen:not(.today)").count(), 1);
    assert.equal(await backgroundOf(chosen), blue);
    assert.equal(await backgroundOf(today), "rgb(217, 229, 255)");
    const otherDay = p.locator(".days button:not(.chosen, .today)").first();
    await otherDay.hover();
    assert.equal(await backgroundOf(otherDay), "rgb(231, 238, 251)");
    assert.equal(await backgroundOf(chosen), blue);
    await today.hover();
    assert.equal(await backgroundOf(today), "rgb(201, 218, 255)");
    assert.equal(await p.locator(".plan .empty, [data-a=newpair]").count(), 0);
    assert.equal((await p.locator(".days").boundingBox()).y, calendarY);
    await backToday.click();
    assert.equal(await backToday.count(), 0);
    assert(await today.evaluate((el) => el === document.activeElement));
    await a("week:7");
    assert.equal(await p.locator(".days [aria-current=date]").count(), 0);
    assert.equal(await backgroundOf(chosen), blue);
    assert.equal(
      await chosen
        .locator("b")
        .evaluate((el) => getComputedStyle(el).textDecorationLine),
      "none",
    );
    await shot("next-week");
    await click(".jump");
    await click("dialog [data-a=today]");
    assert.equal(
      await p.locator(".days [aria-current=date][aria-pressed=true]").count(),
      1,
    );
    await a("nav:home");
    await a("add");
    assert.equal(await p.innerText("dialog h2"), "Новая задача");
    await p.fill("[name=title]", "Моя задача");
    const subjectOptions = () =>
      p.locator("select[name=subject] option").allTextContents();
    assert.deepEqual(await subjectOptions(), ["Другое"]);
    assert(await p.locator("[name=note]").isHidden());
    assert(await p.locator(".add-description").isVisible());
    await p.fill("[name=customSubject]", "Типографика");
    await click("dialog form .primary");
    await p.waitForSelector(".sync-invite");
    await click("[data-cloud=later]");
    assert.equal(await p.locator(".banner").count(), 0);
    await shot("task");
    await p.reload({ timeout: 45000 });
    await p.waitForSelector(".home-grid");
    assert.equal(await p.innerText(".task-rows .tname b"), "Моя задача");
    assert.equal(await p.locator(".sync-invite").count(), 0);
    await p.setViewportSize({ width: 320, height: 680 });
    await a("settings");
    await shot("profile");
    assert.equal(
      await p.locator("dialog [name=pet],dialog [data-guide]").count(),
      0,
    );
    await a("close");
    await click(".group-link");
    await p.waitForSelector("[name=faculty]:enabled");
    assert.equal(await p.locator("[name=searchGroup]").count(), 0);
    assert.equal(await p.inputValue("[name=faculty]"), "");
    assert(await p.isDisabled("[name=course]"));
    assert(await p.isDisabled("[name=group]"));
    assert(await p.isDisabled("dialog .primary"));
    await p.selectOption("[name=faculty]", { label: "8" });
    await p.selectOption("[name=course]", { label: "4" });
    const peers = await p.locator("[name=group] option").allTextContents();
    await p.selectOption("[name=group]", { label: "М8О-407Б-23" });
    await shot("group");
    await click("dialog .primary");
    await p.waitForSelector(".home-grid .edit-schedule");
    assert.equal(
      await p.locator(".plan .group-link,.plan [data-a=newpair]").count(),
      0,
    );
    assert.equal(await p.evaluate(() => account.group), "М8О-407Б-23");
    const quick = p.locator(".group-switch select");
    assert.deepEqual(
      await quick.locator("option").allTextContents(),
      peers.slice(1),
    );
    assert.equal(await quick.inputValue(), "М8О-407Б-23");
    assert.doesNotMatch(await p.textContent(".news"), /воен|вуц|демо/i);
    const visibleNews = p.locator("#news-list li:not([inert]):visible");
    const newsToggle = p.locator(".news-toggle");
    assert.equal(await visibleNews.count(), 1);
    assert(await p.locator("#news-list li:first-child").isVisible());
    const gapToTasks = () =>
      p.evaluate(
        () =>
          $(".start-tasks").getBoundingClientRect().top -
          $(".plan").getBoundingClientRect().bottom,
      );
    const collapsed = await gapToTasks();
    assert(
      await p.evaluate(() => {
        const box = $(".news").getBoundingClientRect();
        return (
          box.top >= $(".plan").getBoundingClientRect().bottom &&
          box.bottom <= $(".start-tasks").getBoundingClientRect().top
        );
      }),
    );
    const preview = p.locator("#news-list li:nth-child(2)");
    const visibility = p.locator(".news-visibility");
    assert(await preview.isVisible());
    assert(
      await preview.evaluate(
        (li) =>
          li.inert &&
          li.clientHeight < li.scrollHeight &&
          getComputedStyle(li.firstElementChild).filter.startsWith("blur("),
      ),
    );
    await visibility.click();
    assert.equal(await visibleNews.count(), 0);
    assert((await gapToTasks()) < collapsed);
    await visibility.click();
    assert.equal(await gapToTasks(), collapsed);
    await newsToggle.focus();
    await p.keyboard.press("Enter");
    assert.equal(await visibleNews.count(), 4);
    assert((await gapToTasks()) > collapsed);
    assert(await preview.locator("button:focus").isVisible());
    assert.equal(await newsToggle.getAttribute("aria-label"), "Свернуть новости");
    const strip = await newsToggle.boundingBox();
    assert.equal(strip.width, (await p.locator(".news").boundingBox()).width - 2);
    assert(strip.height <= 40);
    await newsToggle.click();
    assert.equal(await visibleNews.count(), 1);
    assert.equal(await gapToTasks(), collapsed);
    assert.deepEqual(await p.locator(".news-kind").allTextContents(), [
      "Информация",
      "Перенос",
      "Информация",
      "Перенос",
    ]);
    const dates = await p
      .locator(".news time")
      .evaluateAll((items) => items.map((item) => item.dateTime));
    assert.deepEqual(dates, dates.toSorted());
    assert.deepEqual(dates, [
      "2026-12-24",
      "2026-12-24",
      "2026-12-24",
      "2027-01-13",
    ]);
    await newsToggle.click();
    await p.locator(".news-card").last().click();
    assert.equal(await p.evaluate(() => day), "2027-01-13");
    assert.equal(await p.locator(".moved-icon").count(), 2);
    await a("day:2027-01-12");
    assert.equal(await p.locator(".previous").count(), 2);
    await a("today");
    assert.deepEqual(await p.locator(".slot .time b").allTextContents(), [
      "09:00",
      "10:30",
      "10:45",
      "12:00",
      "18:00",
    ]);
    assert.deepEqual(
      await p.locator("button.lesson .time small").allTextContents(),
      ["14:25", "16:00", "23:00"],
    );
    assert.equal(await p.locator(".previous").count(), 2);
    assert.equal(await p.locator(".previous.live").count(), 0);
    assert.deepEqual(
      await p.locator(".previous .lesson-teacher").allTextContents(),
      await p.evaluate(() =>
        scheduleRows()
          .filter((l) => l.date === day && l.replaced && l.teacher)
          .sort(byStart)
          .map((l) => l.teacher),
      ),
    );
    assert.ok(
      await p
        .locator(".previous")
        .evaluateAll((rows) =>
          rows.every(
            (row) =>
              !row.querySelector(".lesson-status, .moved-icon") &&
              getComputedStyle(row).backgroundColor === "rgba(0, 0, 0, 0)" &&
              [
                ".time b",
                ".time small",
                ".lesson-name b",
                ".lesson-kind",
                ".room",
              ].every(
                (selector) =>
                  getComputedStyle(row.querySelector(selector))
                    .textDecorationLine === "line-through",
              ),
          ),
        ),
    );
    assert.equal(await p.locator(".moved-icon").count(), 1);
    assert.equal(
      await p.innerText(".lesson:has(.moved-icon) .time b"),
      "12:00",
    );
    assert.equal(await p.innerText(".lesson.live .time b"), "10:30");
    await click(".moved-icon");
    assert.match(await p.innerText(".pair-detail"), /12:00 — 16:00/);
    await a("close");
    assert.equal(
      await p.evaluate(() => weekLabel("2026-12-31")),
      "28.12 – 03.01",
    );
    assert.equal(await p.evaluate(() => data.tasks.length), 1);
    assert(await p.evaluate(() => data.lessons.some((l) => l.mai)));
    await a("add");
    const options = await subjectOptions();
    assert.equal(await p.inputValue("[name=subject]"), "Другое");
    const expected = await p.evaluate(() => [
      ...new Set(
        data.lessons
          .filter((l) => l.mai)
          .map((l) =>
            l.subject.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru"),
          ),
      ),
    ]);
    assert.deepEqual(
      options
        .slice(1)
        .map((s) => s.toLocaleLowerCase("ru"))
        .sort(),
      expected.sort(),
    );
    await p.selectOption("[name=subject]", { label: options[1] });
    assert(await p.locator("[name=customSubject]").isHidden());
    await click(".add-description");
    assert(await p.locator("textarea[name=note]:focus").isVisible());
    assert.equal(await p.inputValue("[name=subject]"), options[1]);
    await a("close");
    if (!(await p.locator(".lesson").count())) {
      const date = await p.evaluate(() => spotlight().date);
      await click(".jump");
      await p.fill("dialog input[name=date]", date);
      await click("dialog form .primary");
    }
    assert.equal(await p.locator(".blank-agenda").count(), 0);
    const date = await p.evaluate(() => day);
    const rows = await p.locator(".home-grid .slot.lesson").allTextContents();
    assert(rows.length > 0);
    for (const [width, columns] of emptyColumns) {
      await p.setViewportSize({ width, height: 900 });
      const news = await p.locator(".news").boundingBox();
      const schedule = await p.locator(".plan").boundingBox();
      assert.equal(await visibleNews.count(), 4);
      assert(await newsToggle.isVisible());
      if (width >= 1260) {
        assert(news.x + news.width < schedule.x);
        assert.equal(news.y, schedule.y);
      }
      assert.deepEqual(
        await homeColumns(),
        columns,
        "stable columns at " + width,
      );
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    const plan = await p.locator(".plan").boundingBox();
    assert(Math.abs(plan.x + plan.width / 2 - 720) < 1);
    assert(
      (await p.locator(".start-tasks").boundingBox()).width < plan.width / 2,
    );
    const weekday = await p.locator(".days").boundingBox();
    const month = await p.innerText(".jump");
    assert.equal(month, await p.evaluate(() => monthLabel(day)));
    assert.equal(await p.evaluate(() => monthLabel("2026-12-23")), "Декабрь");
    assert.match(await p.evaluate(() => monthLabel("2026-12-31")), /^Дек.*янв/);
    const toggle = await p.locator(".period").boundingBox();
    const jump = await p.locator(".jump").boundingBox();
    const title = await p.locator(".plan h2").boundingBox();
    assert(title.x + title.width <= jump.x && jump.x + jump.width <= toggle.x);
    assert(
      Math.abs(jump.y + jump.height / 2 - toggle.y - toggle.height / 2) < 1,
    );
    assert(weekday.y - toggle.y - toggle.height < 20);
    const edit = await p.locator(".edit-schedule").boundingBox();
    assert(Math.abs(edit.x + edit.width - weekday.x - weekday.width) < 1);
    assert(plan.y + plan.height - edit.y - edit.height < 14);
    assert.equal(
      await p
        .locator(".edit-schedule")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
    assert(!(await p.innerText(".plan")).includes("Сейчас"));
    await a("period:week");
    assert.deepEqual(await p.locator(".days").boundingBox(), weekday);
    assert.equal(await chosen.count(), 0);
    assert(await backToday.isVisible());
    if (await today.count())
      assert.equal(await backgroundOf(today), "rgb(217, 229, 255)");
    assert.equal(await p.innerText(".jump"), month);
    assert.equal(await p.locator(".week-day").count(), 7);
    assert.deepEqual(
      await p
        .locator(".days button")
        .evaluateAll((buttons) =>
          buttons.map((button) => !!button.querySelector(".free-day")),
        ),
      await p
        .locator(".week-day")
        .evaluateAll((sections) =>
          sections.map(
            (section) => !!section.querySelector(".day-heading small"),
          ),
        ),
    );
    assert.equal(
      await p.locator(".lesson-kind").count(),
      await p.locator(".lesson").count(),
    );
    assert(
      await p.evaluate(() =>
        [...document.querySelectorAll("button.lesson")].every((row) => {
          const l = scheduleRows().find(
            (l) => "pair:" + l.id === row.dataset.a,
          );
          return (
            row.querySelector(".lesson-kind").textContent ===
              lessonKind(l.type) &&
            (row.querySelector(".lesson-info small")?.textContent || "") ===
              l.teacher
          );
        }),
      ),
    );
    const scrollToWeekDay = async (index) => {
      await p.locator(".days button").nth(index).click();
      assert.equal(await p.locator(".week-day").count(), 7);
      assert.equal(
        await p.locator(".period [aria-pressed=true]").innerText(),
        "Неделя",
      );
      const heading = p
        .locator(".week-day")
        .nth(index)
        .locator(".day-heading button");
      assert(
        await heading.evaluate((button) => button === document.activeElement),
      );
      const box = await heading.boundingBox();
      const bottom = await p.evaluate(() =>
        innerWidth <= 800
          ? document.querySelector("nav").getBoundingClientRect().top
          : innerHeight,
      );
      assert(box.y >= 0 && box.y + box.height <= bottom);
    };
    for (const width of [320, 390, 768, 820, 1440]) {
      await p.setViewportSize({ width, height: 844 });
      await shot("week-" + width);
      const strip = await p.locator(".days").boundingBox();
      const left = await p.locator('[data-a="week:-7"]').boundingBox();
      const right = await p.locator('[data-a="week:7"]').boundingBox();
      assert.equal(left.y, strip.y);
      assert.equal(right.y, strip.y);
      assert.equal(left.x + left.width, strip.x);
      assert.equal(strip.x + strip.width, right.x);
      assert(left.width >= 24 && right.width >= 24);
      assert(
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(".plan,.slot,.room,.lesson-info"),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
      );
    }
    await scrollToWeekDay(4);
    await p.setViewportSize({ width: 390, height: 844 });
    await scrollToWeekDay(6);
    await scrollToWeekDay(0);
    await p.locator(`.days [aria-controls="week-${date}"]`).click();
    await a("week:7");
    assert.equal(
      await p.evaluate(() => day),
      await p.evaluate((d) => shift(7, d), date),
    );
    await backToday.click();
    assert.equal(await backToday.count(), 0);
    assert.equal(
      await p.locator(".period [aria-pressed=true]").innerText(),
      "День",
    );
    assert.equal(await p.evaluate(() => day), await p.evaluate(() => key()));
    if (date !== (await p.evaluate(() => key()))) {
      await click(".jump");
      await p.fill("dialog input[name=date]", date);
      await click("dialog form .primary");
    }
    await click(".days [data-a='day:" + date + "']");
    assert.deepEqual(
      await p.locator(".home-grid .slot.lesson").allTextContents(),
      rows,
    );
    assert.equal(await p.locator("nav [aria-current]").innerText(), "Главная");
    assert.equal(
      await p.locator("button.lesson .room").first().innerText(),
      await p.evaluate(() => daily(day)[0].room),
    );
    await click("button.lesson");
    await p.waitForSelector(".from-mai");
    await shot("pair");
    const subject = await p.innerText(".pair-heading h2");
    await click(".homework");
    assert.equal(await p.inputValue("[name=subject]"), subject);
    await p.fill("[name=title]", "Тест по паре");
    await click(".shortcuts button:nth-child(2)");
    assert.equal(
      await p.inputValue("[name=date]"),
      await p.evaluate(() => shift(1)),
    );
    await shot("homework");
    await click("dialog form .primary");
    await sync();
    assert.equal(await p.evaluate(() => data.tasks.at(-1).subject), subject);
    await a("nav:tasks");
    await shot("tasks");
    await p.selectOption(".subject-filter", subject);
    assert((await p.locator(".row:visible").count()) >= 1);
    await a("nav:home");
    await click(".jump");
    const target = await p.evaluate(() => shift(30));
    await p.fill("dialog input[name=date]", target);
    await click("dialog form .primary");
    assert.equal(await p.evaluate(() => day), target);
    await shot("plan");
    await a("edit-schedule");
    await a("newpair");
    await shot("newpair");
    await a("close");
    await a("nav:memes");
    await p.getByRole("heading", { name: /^Ачивки/ }).waitFor();
    await click("[data-shelf=locked]");
    await shot("collection");
    assert.equal(
      await p.locator(".tile:visible .photo:not(.locked)").count(),
      0,
    );
    await a("meme:tiger");
    await shot("locked");
    await click(".locked-help .primary");
    await p.waitForSelector(".stats");
    await shot("stats");
    await a("meme:tiger");
    await shot("reaction");
    await a("close");
    await sync();

    assert.equal(await p.evaluate(() => data.tasks.length), 2);
    await a("settings");
    await a("close");
    await p.reload();
    await p.waitForSelector(".home-grid");
    assert.equal(await p.evaluate(() => account.group), "М8О-407Б-23");
    assert.equal(await p.evaluate(() => data.tasks.length), 2);
    await a("period:week");
    await a("week:7");
    const original = await p.evaluate(() => ({
      day,
      personal: personalState(),
    }));
    const other = peers.slice(1).find((name) => name !== "М8О-407Б-23");
    await p.route(
      "**/api/schedule",
      (route) =>
        route.fulfill({ status: 503, json: { error: "Нет расписания" } }),
      { times: 1 },
    );
    await quick.selectOption(other);
    await p.getByText("Нет расписания", { exact: true }).waitFor();
    assert.equal(await quick.inputValue(), "М8О-407Б-23");
    await quick.selectOption(other);
    await p.waitForFunction((name) => account.group === name, other);
    assert.equal(await quick.inputValue(), other);
    assert.equal(await p.locator("dialog[open]").count(), 0);
    assert(await p.evaluate(() => weekView));
    assert.deepEqual(
      await p.evaluate(() => ({ day, personal: personalState() })),
      original,
    );
    await p.reload();
    await p.waitForSelector(".group-switch select:enabled");
    assert.equal(await quick.inputValue(), other);
    await a("settings");
    await a("reset-demo");
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => data.tasks.length), 2);
    await a("reset-demo");
    await a("confirm-reset-demo");
    await p.waitForSelector(".start-plan .blank-agenda");
    assert(
      await p.evaluate(() => tab === "home" && !weekView && day === key()),
    );
    assert.deepEqual(
      await p.evaluate(() => data),
      await p.evaluate(() => ({
        ...blankPlanner(),
        schedule: {},
      })),
    );
    await p.reload();
    await p.waitForSelector(".start-plan .group-link");
    assert.equal(await p.evaluate(() => account.group), undefined);
    assert.equal(await p.evaluate(() => data.tasks.length), 0);
    assert.equal(await p.evaluate(() => data.lessons.length), 0);
    await a("add");
    await p.fill("[name=title]", "Первая задача после сброса");
    assert.deepEqual(await subjectOptions(), ["Другое"]);
    await click("dialog form .primary");
    await p.waitForSelector(".sync-invite");
    assert.equal(await p.evaluate(() => data.tasks.at(-1).subject), "Другое");
    assert.deepEqual(errors, []);
    console.log(
      "PASS guest, instant home, persistence, group selection, MAI, day/week, homework, filters, date, locked meme, reload, reset demo",
    );
  } finally {
    await b.close();
  }
})();
