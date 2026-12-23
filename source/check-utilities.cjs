const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const { join } = require("node:path");
const url =
  process.argv[2] || pathToFileURL(join(__dirname, "dist/offline.html")).href;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ reducedMotion: "reduce" });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.clock.setFixedTime(new Date(2026, 11, 24, 8));
    await p.goto(url);
    const action = (name) => p.click('[data-a="' + name + '"]');
    await action("nav:utilities");
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator(".utility-tile").count(), 4);
    for (const width of [1440, 951, 801, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      assert(
        await p.evaluate(() => {
          const labels = [...document.querySelectorAll("nav .nav-label")].map(
            (e) => e.getBoundingClientRect(),
          );
          return (
            document.documentElement.scrollWidth <= innerWidth &&
            labels.every(
              (r, i) =>
                r.right <= innerWidth &&
                r.left >= 0 &&
                (!i || r.left > labels[i - 1].right),
            )
          );
        }),
        "navigation at " + width,
      );
    }
    const close = async () => {
      assert(
        await p.evaluate(() => dialog.scrollWidth <= dialog.clientWidth + 1),
      );
      await p.keyboard.press("Escape");
      assert.equal(await p.locator("dialog[open]").count(), 0);
    };
    // Two overlapping lessons in an isolated browser. Do not write to the server.
    await p.evaluate(() => {
      data.lessons = [
        ["09:00", "12:00"],
        ["11:00", "14:00"],
      ].map(([time, end], i) => ({
        id: "test" + i,
        date: key(),
        time,
        end,
        subject: "Тестовый предмет",
        teacher: "И. П. Тестова",
        mai: true,
      }));
      render();
    });
    const before = await p.evaluate(() => JSON.stringify(data));
    await action("utility:variants");
    const result = () => p.innerText(".utility-answer strong");
    assert.equal(await result(), "Твой вариант № 7");
    assert.equal(
      await p.locator(".utility-results .utility-person").count(),
      3,
    );
    for (const [rule, num] of [
      ["1", 2],
      ["2", 52],
      ["3", 16],
      ["4", 2],
    ]) {
      await p.selectOption("select[name=rule]", rule);
      assert.equal(await result(), "Твой вариант № " + num);
    }
    await p.fill("[name=divisor]", "0");
    assert.equal(await p.locator(".utility-answer").count(), 0);
    await p.fill("[name=divisor]", "13");
    assert.equal(await result(), "Твой вариант № " + (230452 % 13));
    await p.selectOption("select[name=student]", "1");
    assert.equal(await result(), "Твой вариант № " + (230417 % 13));
    await close();

    await action("utility:reports");
    assert.equal(await p.locator(".utility-report").count(), 4);
    await p.selectOption(".utility-body select", "Экзамен");
    assert.equal(await p.locator(".utility-report").count(), 1);
    assert.match(await p.innerText(".utility-report summary"), /Тестова/);
    await p.click(".utility-report summary");
    assert.equal(await p.locator(".utility-review:visible").count(), 2);
    await close();

    await action("utility:windows");
    const search = p.locator(".utility-guests input");
    await search.fill("алешина");
    await p.locator(".utility-options button").first().click();
    await search.fill("408");
    await p.locator(".utility-options button").first().click();
    assert.equal(await p.locator(".utility-chosen button").count(), 2);
    const slots = () => p.locator(".utility-day span").allTextContents();
    const available = await slots();
    assert(available.length > 0);
    const first = p.locator(".utility-day").first();
    assert.match(await first.innerText(), /24 дек/);
    for (const time of await first.locator("span").allTextContents())
      assert(time.slice(0, 5) >= "14:00");
    await p.selectOption(".utility-dates select", "120");
    const mins = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    assert.deepEqual(
      await slots(),
      available.filter((time) => {
        const [a, b] = time.split("–");
        return mins(b) - mins(a) >= 120;
      }),
    );
    await p.fill(".utility-dates input", "2026-12-27");
    assert.doesNotMatch(await p.innerText(".utility-slots"), /27 дек/);
    await p.locator(".utility-chosen button").first().click();
    await p.locator(".utility-chosen button").click();
    assert.equal((await slots()).length, 0);
    await close();

    await action("utility:scrolls");
    await p.locator(".scroll-hints button").first().click();
    await p.click(".scroll-reply summary");
    assert(await p.isVisible(".scroll-log blockquote"));
    const question = p.locator(".scroll-question input");
    await question.fill("Что сдавать по дизайну?");
    await question.press("Enter");
    assert.match(await p.innerText(".scroll-log"), /макет/);
    await question.fill("<b>Несуществующий запрос</b>");
    await p.click(".scroll-question button");
    assert.match(await p.innerText(".scroll-log"), /Не нашёл/);
    assert.equal(await p.locator(".scroll-mine b").count(), 0);
    await close();
    assert.equal(await p.evaluate(() => JSON.stringify(data)), before);
    await action("nav:home");
    assert(await p.isVisible(".plan"));
    assert.deepEqual(errors, []);
    console.log(
      "PASS utilities, layout, variant rules, reviews, intersecting schedules, chat and planner isolation",
    );
  } finally {
    await browser.close();
  }
})();
