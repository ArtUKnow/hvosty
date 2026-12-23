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
    await p.waitForSelector(".first-visit");
    await p.waitForSelector("#boot", { state: "detached" });
    assert.equal(await p.locator(".entry,.lesson,.task,.banner").count(), 0);
    await click(".sign-in");
    await shot("login");
    await click("[data-cloud=signup]");
    assert.equal(await p.locator(".register input").count(), 2);
    assert.equal(await p.locator(".register select").count(), 0);
    await shot("register");
    await click("[data-cloud=enter]");
    await click(".auth-back");
    await p.waitForSelector(".home-grid");
    assert.equal(await p.locator("[data-guide], [name=pet]").count(), 0);
    assert.equal(await p.evaluate(() => account.group), undefined);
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
      [1440, 900],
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
        assert(Math.abs(addTask.y - pick.y) < 1);
        const title = await p.locator(".start-tasks h2").boundingBox();
        const panel = await hint.boundingBox();
        const above = panel.y - title.y - title.height;
        const below = addTask.y - panel.y - panel.height;
        assert(Math.abs(above - below) < 1, "task hint centered vertically");
      }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    assert.deepEqual(await p.locator("nav .nav-label").allTextContents(), [
      "Сегодня",
      "Задачи",
      "Пары",
      "Итоги",
      "Мемы",
    ]);
    assert.equal(await p.locator(".plan .start-cat").count(), 0);
    assert.deepEqual(await p.locator(".slot .time").allTextContents(), [
      "09:00–10:30",
      "10:45–12:15",
      "13:00–14:30",
    ]);
    assert.equal(await p.evaluate(() => data.lessons.length), 0);
    assert.equal(await p.locator(".plan .days button").count(), 7);
    assert.equal(
      await p.locator(".plan [data-a=newpair], .day-heading").count(),
      0,
    );
    await click(".days button:not(.today)");
    assert.equal(await p.locator(".days .chosen:not(.today)").count(), 1);
    assert.equal(await p.locator(".days [aria-current=date]").count(), 1);
    assert.equal(
      await p.locator(".plan h2, .plan .empty, [data-a=newpair]").count(),
      0,
    );
    await a("today");
    await a("week:7");
    assert.equal(await p.locator(".days [aria-current=date]").count(), 0);
    const chosen = p.locator(".days [aria-pressed=true]");
    assert.equal(
      await chosen.evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
    assert.equal(
      await chosen
        .locator("b")
        .evaluate((el) => getComputedStyle(el).textDecorationLine),
      "underline",
    );
    await shot("next-week");
    await a("today");
    assert.equal(
      await p.locator(".days [aria-current=date][aria-pressed=true]").count(),
      1,
    );
    await a("nav:home");
    await a("add");
    assert.equal(await p.innerText("dialog h2"), "Новая задача");
    await p.fill("[name=title]", "Моя задача");
    await p.fill("[name=subject]", "Типографика");
    await click("dialog form .primary");
    await p.waitForSelector(".sync-invite");
    await click("[data-cloud=later]");
    await shot("task");
    await p.reload({ timeout: 45000 });
    await p.waitForSelector(".home-grid");
    assert.equal(await p.innerText(".hero-task"), "Моя задача");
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
    await p.waitForSelector("[name=searchGroup]:enabled");
    assert.equal(await p.inputValue("[name=faculty]"), "");
    assert.equal(await p.inputValue("[name=group]"), "");
    await p.fill("[name=searchGroup]", "407");
    assert((await p.locator(".group-results button").count()) > 1);
    assert(await p.isDisabled("dialog .primary"));
    await p
      .locator(".group-results button", { hasText: "М8О-407Б-23" })
      .click();
    assert.equal(await p.inputValue("[name=group]"), "М8О-407Б-23");
    await p.fill("[name=searchGroup]", "M8O 407B 23");
    assert.equal(await p.inputValue("[name=group]"), "М8О-407Б-23");
    assert.equal(await p.inputValue("[name=course]"), "4");
    assert.equal(await p.inputValue("[name=faculty]"), "Институт №8");
    await p.fill("[name=searchGroup]", "99999999");
    assert.equal(await p.inputValue("[name=group]"), "");
    assert(await p.isDisabled("dialog .primary"));
    await p.selectOption("[name=faculty]", { label: "8" });
    await p.selectOption("[name=course]", { label: "4" });
    await p.selectOption("[name=group]", { label: "М8О-407Б-23" });
    assert.equal(await p.inputValue("[name=searchGroup]"), "");
    await shot("group");
    await click("dialog .primary");
    await p
      .locator(".home-grid .group-link", { hasText: "М8О-407Б-23" })
      .waitFor();
    assert.equal(await p.evaluate(() => data.tasks.length), 1);
    assert(await p.evaluate(() => data.lessons.some((l) => l.mai)));
    await a("nav:plan");
    if (!(await p.locator(".lesson").count())) {
      const date = await p.evaluate(() => spotlight().date);
      await click(".jump");
      await p.fill("dialog input[name=date]", date);
      await click("dialog form .primary");
    }
    assert.equal(await p.locator(".blank-agenda").count(), 0);
    assert.equal(
      await p.locator(".lesson .room").first().innerText(),
      await p.evaluate(() => daily(day)[0].room),
    );
    await click(".lesson");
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
    await shot("tasks");
    await p.selectOption(".subject-filter", subject);
    assert((await p.locator(".row:visible").count()) >= 1);
    await a("nav:plan");
    await click(".jump");
    const target = await p.evaluate(() => shift(30));
    await p.fill("dialog input[name=date]", target);
    await click("dialog form .primary");
    assert.equal(await p.evaluate(() => day), target);
    await shot("plan");
    await a("newpair");
    await shot("newpair");
    await a("close");
    await a("nav:memes");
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
    assert.deepEqual(errors, []);
    console.log(
      "PASS guest, instant home, persistence, group search, MAI, homework, filters, date, locked meme, reload",
    );
  } finally {
    await b.close();
  }
})();
