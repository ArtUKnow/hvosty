// Called by check_news.py. Commands over stdin model Telegram updates in an isolated DB.
const assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
const { join } = require("node:path");
const input = require("node:readline").createInterface({
  input: process.stdin,
});
const events = input[Symbol.asyncIterator]();
const [, , url, output] = process.argv;
async function incoming(what) {
  console.log(what);
  assert.equal((await events.next()).value, "ok");
}
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (error) => errors.push(error.message));
    const click = (label) =>
      p.getByRole("button", { name: label, exact: true }).click();
    async function shot(name, width, height) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(300);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (output)
        await p.screenshot({
          path: join(output, name + ".png"),
          animations: "disabled",
        });
    }
    await p.goto(url);
    await p.waitForSelector(".home-grid");
    await p.locator('[data-a="settings"]').click();
    await click("Подключить Telegram");
    await click("Войти в аккаунт");
    await p.evaluate(async () => {
      const info = await requestApi("register", {
        fullName: "Иванов Иван Петрович",
        faculty: "Институт №8",
        group: "М8О-407Б-23",
        login: "student",
        password: "isolated-test",
      });
      setProfile(info);
    });
    await p.waitForFunction(() => bulletin.bot === "HvostyFixtureBot");
    await p.locator('[data-a="settings"]').click();
    await click("Подключить Telegram");
    await click("Получить ссылку");
    assert.match(
      await p.locator("dialog a.primary").getAttribute("href"),
      /^https:\/\/t\.me\/HvostyFixtureBot\?start=[a-zA-Z0-9_-]+$/,
    );
    await incoming("start");
    await p.waitForSelector(".news-setup code");
    await incoming("join");
    await p.waitForFunction(() => bulletin.stage === "linked");
    await click("Закрыть");
    await p.evaluate(async (target) => {
      data.lessons.push({
        id: "student-1",
        subject: "Математический анализ",
        date: target,
        time: "09:00",
        end: "10:30",
        room: "Б-204",
        type: "Лекция",
      });
      save();
      await currentSave;
    }, process.env.TARGET_DATE);
    await incoming("messages");
    await p.reload();
    await p.waitForSelector(".news-card.news-row");
    await p.setViewportSize({width:390,height:844});
    await p.waitForSelector(".news-toggle");
    await p.evaluate((target) => {
      day = target;
      render();
    }, process.env.TARGET_DATE);
    assert.equal(await p.evaluate(() => daily(day)[0].time), "10:45");
    assert.equal(await p.evaluate(() => daily(day)[0].end), "12:15");
    assert.equal(await p.evaluate(() => data.lessons[0].time), "09:00");
    assert.match(await p.locator(".plan").innerText(), /из чата/);
    const cases = await p.evaluate(() => {
      const f = bulletin.items[0].facts,
        lesson = data.lessons[0];
      const alt = (facts, rows = [lesson]) =>
        applyNotice(rows, { id: 999, facts: { ...f, ...facts } });
      const conflict = alt({}, [
        lesson,
        { ...lesson, subject: "История", time: "11:00", end: "12:30" },
      ]);
      const ambiguous = alt({}, [lesson, { ...lesson, id: "mai-2" }]);
      const cancelled = [lesson],
        changedRoom = [lesson];
      alt({ action: "cancel" }, cancelled);
      alt({ action: "room", room: "В-512" }, changedRoom);
      return [
        !!conflict.applied,
        !!ambiguous.applied,
        cancelled[0].cancelled,
        changedRoom[0].room,
      ];
    });
    assert.deepEqual(cases, [false, false, true, "В-512"]);
    assert.equal(
      await p.locator(".news-toggle").getAttribute("aria-label"),
      "Развернуть новости (3)",
    );
    assert.equal(await p.locator(".news-row").count(), 3);
    assert.equal(
      await p.locator(".news-row strong").first().textContent(),
      "Перенос пары",
    );
    await p.locator(".news-card").first().click();
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      "slot-student-1",
    );
    assert.equal(await p.locator(".lesson.previous").count(), 1);
    assert.equal(await p.locator(".lesson .moved-icon").count(), 1);
    assert.deepEqual(
      await p
        .locator(".news .keks-banner")
        .evaluateAll((els) => els.map((el) => el.dataset.scene)),
      ["clock", "map", "fire"],
    );
    for (const [w, h] of [
      [1440, 900],
      [1280, 900],
      [1024, 768],
      [390, 844],
      [320, 568],
    ]) {
      await shot("news-" + w, w, h);
      assert.equal(
        await p.locator("li:not([inert]) .news-row:visible").count(),
        1,
      );
    }
    await click("Все новости");
    await p.waitForFunction(() => bulletin.seen > 0);
    assert.equal(await p.locator(".news-list article").count(), 3);
    assert.equal(
      await p.locator(".news-list a").first().getAttribute("href"),
      "https://t.me/c/2345678901/12",
    );
    await shot("news-list", 390, 844);
    await click("Отменить изменение");
    await p.waitForFunction(() => daily(day)[0]?.time === "09:00");
    await p.reload();
    await p.waitForFunction(() => bulletin.items?.some((n) => n.ignored));
    assert.equal(await p.evaluate(() => effectiveLessons[0].time), "09:00");
    await click("Все новости");
    await p.locator(".news-list > button").click();
    await click("Отключить чат");
    await p.waitForFunction(() => bulletin.stage === "off");
    await p.reload();
    await p.waitForFunction(() => bulletin.stage === "off");
    assert.equal(await p.locator(".news-row").count(), 0);
    await p.evaluate(() => {
      if (data.lessons.length !== 1 || data.lessons[0].time !== "09:00")
        throw Error("Telegram modified the planner");
    });
    // Confirm guest schedule changes through the normal MAI request and rendering path.
    await p.evaluate(async () => {
      await requestApi("logout", {});
      openLocal();
    });
    let v = 0;
    const today = await p.evaluate(() => key());
    const tomorrow = await p.evaluate(() => shift(1));
    await p.route("**/api/schedule", async (r) => {
      const lesson = {
        id: "mai-0",
        subject: "Физика",
        time: "09:00",
        end: "10:30",
        room: "Б-204",
        teacher: "Иванов",
        type: "Лекция",
        date: tomorrow,
        mai: true,
      };
      const group = r.request().postDataJSON().group;
      if (v > 0) Object.assign(lesson, { room: "А-102", id: "mai-8" });
      await r.fulfill({
        json: {
          group,
          faculty: "8",
          lessons: [lesson],
          updated: Math.floor(Date.now() / 1000),
          warning: null,
        },
      });
    });
    async function refresh(group = "M1") {
      await p.evaluate(async (group) => {
        await loadGuestSchedule({ faculty: "8", group });
        render();
      }, group);
    }
    await refresh();
    assert.equal(await p.locator(".news-row").count(), 0);
    v++;
    await refresh();
    await refresh();
    assert.equal(await p.locator(".news-row").count(), 1);
    assert.equal(await p.locator(".news-toggle").count(), 0);
    assert.match(await p.locator(".news-row").innerText(), /Б-204 → А-102/);
    await p.reload();
    await p.waitForSelector(".news-row");
    await click("Все новости");
    await click("Показать день");
    assert.equal(await p.evaluate(() => day), tomorrow);
    assert.notEqual(today, tomorrow);
    assert.match(await p.locator(".plan").innerText(), /А-102/);
    await refresh("M2");
    assert.equal(await p.locator(".news-row").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS browser, Telegram, mobile feed, changes, date, isolation",
    );
  } finally {
    input.close();
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
