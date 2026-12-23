const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      acceptDownloads: true,
    });
    p.setDefaultTimeout(2500);
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    const shot = async (n) => {
      await p.waitForTimeout(230);
      await p.screenshot({ path: n + ".png" });
    };
    const c = (a) =>
        p
          .locator('[data-a="' + a + '"]')
          .first()
          .click(),
      first = (a) =>
        p
          .locator('[data-a^="' + a + '"]')
          .first()
          .click(),
      f = (k, v) => p.locator('[name="' + k + '"]').fill(v),
      submit = () => p.locator("form .primary").click(),
      body = () => p.locator("body").innerText(),
      stored = () => p.evaluate(() => JSON.parse(localStorage["hvosty-v1"])),
      eq = assert.equal;
    await p.goto("file://" + require("path").resolve("dist/offline.html"));
    await require("./test-fixture.cjs")(p);
    await p.evaluate(() => document.fonts.ready);
    await shot("phone");
    await p.setViewportSize({ width: 1440, height: 1000 });
    await shot("desktop");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => window.scrollTo(0, 800));
    await shot("bottom");
    await p.evaluate(() => window.scrollTo(0, 0));
    await c("nav:stats");
    await shot("stats");
    assert(!(await body()).includes("'+"));
    await c("meme:tiger");
    await c("caption");
    await p
      .locator(".mycaption")
      .fill("До экзамена ещё целая ночь. Вот такие дела, собачка.");
    const dl = p.waitForEvent("download");
    await c("download");
    await (await dl).saveAs("post.png");
    await c("close");
    await c("nav:home");
    await c("detail:" + (await stored()).tasks[0].id);
    await shot("detail");
    await first("later:");
    await first("move:");
    await c("detail:" + (await stored()).tasks[0].id);
    await first("later:");
    await first("move:");
    assert(await p.locator(".task-reaction .panic").isVisible());
    eq(await p.locator("dialog[open]").count(), 0);
    await c("dismiss-reaction");
    await c("nav:home");
    await first("pair:");
    await first("editpair:");
    await f("room", "А-123");
    await submit();
    assert((await body()).includes("А-123"));
    await c("edit-schedule");
    await c("newpair");
    await f("subject", "Тест");
    await f("room", "Кафедра");
    await f("end", "08:00");
    await submit();
    assert((await body()).includes("позже"));
    await f("end", "10:00");
    await submit();
    const pair = (await stored()).lessons.at(-1);
    await c("pair:" + pair.id);
    await first("droppair:");
    await first("delpair:");
    await c("week:7");
    await c("week:-7");
    await c("nav:home");
    for (let i = 0; i < 4; i++) {
      await first("done:");
      await shot("complete" + i);
      assert(await p.locator(".progress + .task-reaction").isVisible());
      eq(await p.locator("dialog[open]").count(), 0);
      await c("dismiss-reaction");
      eq(await p.locator(".task-reaction").count(), 0);
    }
    eq((await stored()).opened.length, 8);
    await c("nav:memes");
    await shot("memes");
    await c("nav:tasks");
    await c("filter:done");
    await first("done:");
    eq((await stored()).tasks.filter((t) => !t.done).length, 1);
    await c("add");
    await shot("form");
    await f("title", "Тестовый доклад");
    assert.deepEqual(
      await p.evaluate(() =>
        scheduleSubjects([
          { mai: true, subject: "Численные методы" },
          { mai: true, subject: " численные  МЕТОДЫ " },
          { mai: true, subject: " " },
          { subject: "Личная пара" },
        ]),
      ),
      ["Численные методы"],
    );
    await f("customSubject", "Химия");
    await p.click(".add-description");
    await f("note", "Сделать график <img onerror=alert()>");
    await submit();
    await p.reload();
    assert((await body()).includes("Тестовый доклад"));
    const t = (await stored()).tasks.at(-1);
    await c("detail:" + t.id);
    await first("edit:");
    eq(await p.inputValue("[name=customSubject]"), "Химия");
    eq(
      await p.inputValue("[name=note]"),
      "Сделать график <img onerror=alert()>",
    );
    assert(await p.locator("[name=note]").isVisible());
    await f("title", "Доклад в четверг");
    await submit();
    await c("detail:" + t.id);
    await first("remove:");
    await first("delete:");
    eq((await stored()).tasks.length, 7);
    await c("settings");
    await c("sound");
    eq((await stored()).sound, true);
    await p.evaluate(() => localStorage.setItem("other-key", "keep"));
    await c("reset-demo");
    await c("back");
    eq((await stored()).tasks.length, 7);
    await c("reset-demo");
    await c("confirm-reset-demo");
    await p.waitForSelector(".start-plan");
    eq((await stored()).sound, false);
    eq(await p.evaluate(() => localStorage.getItem("other-key")), "keep");
    await p.reload();
    await p.waitForSelector(".start-plan");
    eq((await stored()).tasks.length, 0);
    eq((await stored()).lessons.length, 0);
    await require("./test-fixture.cjs")(p);
    for (const w of [320, 375, 390, 800, 820, 1024, 1440]) {
      await p.setViewportSize({ width: w, height: w > 1200 ? 1020 : 760 });
      for (const a of ["home", "memes", "tasks", "stats"]) {
        await c("nav:" + a);
        await p.evaluate(() => document.fonts.ready);
        const overflow = await p.evaluate(() =>
          Array.from(
            document.querySelectorAll(
              "body,main,.task,.task-rows,h1,h2,.lesson,.days,.actions,.wrap,nav,.card",
            ),
          )
            .filter((x) => x.scrollWidth > x.clientWidth + 2)
            .map((x) => x.className),
        );
        eq(overflow.length, 0, [w, a, ...overflow].join(" "));
        if (a === "tasks") {
          const lines = await p
            .locator(".tasks h2")
            .evaluate(
              (el) =>
                el.clientHeight / parseFloat(getComputedStyle(el).fontSize),
            );
          eq(lines < 1.65, true, "single-line heading at " + w);
        }
        if (w === 1440 || w === 320) await shot(a + w);
      }
    }
    eq(errs.length, 0, errs.join());
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
