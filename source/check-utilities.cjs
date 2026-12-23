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
    await action("utility:variants");
    assert.equal(await p.locator(".utility-body select").count(), 0);
    if (url.startsWith("file:")) {
      assert(await p.isVisible(".variant-site"));
      await close();
    } else {
      await p.click(".utility-body [data-cloud=enter]");
      assert(await p.isVisible("form[data-cloud=login]"));
      await p.click(".auth-back");
    }

    // Exercise the hosted sign-in flow without creating accounts on the server.
    const hostedUrl = "http://hvosty.test/";
    await p.route(hostedUrl, (route) =>
      route.fulfill({ path: join(__dirname, "dist/index.html") }),
    );
    let state = await p.evaluate(() => blankPlanner());
    const faculty = "Институт №8";
    let group;
    let student;
    const profile = () => ({
      account: { login: "student", uid: 1, faculty, group, student },
      state,
      revision: 1,
      lessons: [],
    });
    let signedIn = false;
    await p.route(hostedUrl + "api/*", (route) => {
      const request = route.request();
      switch (new URL(request.url()).pathname) {
        case "/api/groups":
          return route.fulfill({
            json: {
              groups: ["М8О-406Б-23", "М8О-407Б-23"].map((name) => ({
                name,
                fac: faculty,
                course: "4",
              })),
            },
          });
        case "/api/me":
          return route.fulfill({
            json: signedIn ? profile() : { account: null },
          });
        case "/api/register":
          group = request.postDataJSON().group;
          state = request.postDataJSON().state;
          signedIn = true;
          return route.fulfill({ json: profile() });
        case "/api/state":
          state = request.postDataJSON().state;
          return route.fulfill({ json: { revision: 2 } });
        case "/api/news":
          return route.fulfill({ json: { uid: 1, stage: "off", items: [] } });
        default:
          return route.abort();
      }
    });
    await p.goto(hostedUrl);
    await action("nav:utilities");
    await action("utility:variants");
    await p.click(".utility-body [data-cloud=enter]");
    assert.equal(await p.locator(".entry [name=fullName]").count(), 0);
    await p.click(".entry .swap");
    const name = p.locator(".entry [name=fullName]");
    assert(await name.isVisible());
    await p.fill("[name=login]", "student");
    await p.fill("[name=password]", "test-password");
    await p.selectOption(".register [name=faculty]", faculty);
    await p.selectOption(".register [name=course]", "4");
    assert(await p.isDisabled(".register .primary"));
    await p.selectOption(".register [name=group]", "М8О-407Б-23");
    for (const empty of ["", "   "]) {
      await name.fill(empty);
      await p.click(".entry .primary");
      assert(await name.evaluate((field) => !field.validity.valid));
      assert.equal(signedIn, false);
    }
    await name.fill("АЛЕШИНА  Алина Ивановна");
    assert.match(await p.innerText("#name-hint"), /№\s*1\./);
    await name.fill("Нет Такого Человека");
    assert.doesNotMatch(await p.innerText("#name-hint"), /№/);
    await name.fill(" Жукова  Александра Петровна ");
    await p.selectOption(".register [name=group]", "М8О-406Б-23");
    assert.doesNotMatch(await p.innerText("#name-hint"), /№/);
    await p.selectOption(".register [name=group]", "М8О-407Б-23");
    assert.match(await p.innerText("#name-hint"), /№\s*7\./);
    await p.click(".entry .primary");
    await p.waitForSelector("dialog[open] [name=rule]");
    assert.equal(state.fullName, "Жукова Александра Петровна");
    assert.equal(group, "М8О-407Б-23");
    assert.equal(state.variantProfile, undefined);
    const result = () => p.innerText(".utility-answer strong");
    const choose = (key) => p.selectOption("[name=rule]", key);
    const matches = p.locator(".utility-results .utility-person");
    const initial = async (position) => {
      assert.equal(await p.locator("[name=student]").count(), 0);
      assert.equal(await p.inputValue("[name=rule]"), "");
      assert.equal(await p.innerText(".utility-results"), "");
      assert.equal(await result(), "Твой вариант № " + position);
      assert(await p.isVisible(".utility-body > .utility-answer:first-child"));
    };
    await initial(7);
    assert.match(await p.innerText(".utility-answer"), /230452/);
    await choose("0");
    assert.equal(await matches.count(), 3);
    for (const [rule, num] of [
      ["1", 2],
      ["2", 52],
      ["3", 16],
      ["4", 2],
      ["5", 7],
      ["6", 6],
      ["7", 7],
    ]) {
      await choose(rule);
      assert.equal(await result(), "Твой вариант № " + num);
    }
    await p.fill("[name=divisor]", "7");
    assert.equal(await result(), "Твой вариант № 7");
    await choose("5");
    assert.equal(await result(), "Твой вариант № 0");
    for (const bad of ["", "0", "-1", "1.5"]) {
      await p.fill("[name=divisor]", bad);
      assert.equal(await matches.count(), 0);
      assert(await p.isVisible(".utility-body [role=alert]"));
    }
    await p.fill("[name=divisor]", "13");
    await choose("4");
    assert.equal(await result(), "Твой вариант № " + (230452 % 13));
    await choose("8");
    assert.equal(await matches.count(), 0);
    const formula = p.locator("[name=formula]");
    await formula.fill("(n - 1) % 10 + 1");
    assert.equal(await result(), "Твой вариант № 7");
    assert.equal(await matches.count(), 7);
    await formula.fill("(230452 % 13) + 1");
    assert.equal(await result(), "Твой вариант № " + ((230452 % 13) + 1));
    assert.equal(await matches.count(), 0);
    for (const bad of [
      "n / 0",
      "n % 0",
      "n / 2",
      "(z",
      "n - 9",
      "n^99",
      "alert(1)",
      "<b>n</b>",
    ]) {
      await formula.fill(bad);
      assert.equal(await matches.count(), 0);
      assert(await p.isVisible(".utility-body [role=alert]"), bad);
    }
    await formula.fill("floor(z / 10) % 10 + n * 2 + s");
    assert.equal(await result(), "Твой вариант № 35");
    await formula.fill("(n − 9) mod 5 + 2^2");
    assert.equal(await result(), "Твой вариант № 7");
    await choose("");
    await initial(7);
    await p.click(".utility-answer .ib");
    await p.fill("[name=position]", "11");
    await p.fill("[name=book]", "001234");
    await p.click("#variant-profile .primary");
    await p.waitForFunction(() => !saving && !failed);
    await initial(11);
    await choose("0");
    assert.equal(await matches.count(), 3);
    await close();
    await p.reload();
    await action("nav:utilities");
    await action("utility:variants");
    await initial(11);
    await choose("2");
    assert.equal(await result(), "Твой вариант № 34");
    await close();
    assert.equal(state.fullName, "Жукова Александра Петровна");
    // A real list position does not require the student's record book.
    state = {
      ...state,
      fullName: "Студент Иван Петрович",
      variantProfile: undefined,
    };
    student = { group, fullName: state.fullName, position: 8 };
    await p.reload();
    await action("nav:utilities");
    await action("utility:variants");
    await initial(8);
    assert(await p.isHidden("#variant-profile"));
    await choose("0");
    assert.equal(await matches.count(), 3);
    await choose("1");
    assert.equal(await matches.count(), 0);
    assert.match(await p.innerText(".utility-body [role=alert]"), /зачётки/);
    await choose("8");
    await formula.fill("n % 5 + 1");
    assert.equal(await result(), "Твой вариант № 4");
    await close();
    student = undefined;
    // Accounts without a matching name must never inherit someone else's numbers.
    for (const fullName of ["", "Неизвестный Студент"]) {
      state = { ...state, fullName, variantProfile: undefined };
      await p.reload();
      await action("nav:utilities");
      await action("utility:variants");
      if (fullName) {
        assert(await p.isHidden("#variant-profile"));
        await p.click(".utility-answer .ib");
      }
      assert(await p.isVisible("#variant-profile"));
      assert.equal(await p.inputValue("[name=position]"), "");
      assert.equal(await p.inputValue("[name=book]"), "");
      assert.equal(await matches.count(), 0);
      assert(await p.isHidden("[name=rule]"));
      await close();
    }
    group = "М8О-406Б-23";
    await p.reload();
    await action("nav:utilities");
    await action("utility:variants");
    await p.click(".utility-answer .ib");
    await p.fill("#variant-profile [name=fullName]", "Дарья Исаева");
    assert.equal(await p.inputValue("[name=position]"), "7");
    assert.equal(await p.inputValue("[name=book]"), "230617");
    await p.click("#variant-profile .primary");
    await p.waitForFunction(() => !saving && !failed);
    await initial(7);
    await choose("0");
    assert.equal(await matches.count(), 3);
    assert.doesNotMatch(await p.innerText(".utility-results"), /Исаева/);
    assert.match(await p.innerText(".utility-results"), /Жукова/);
    await close();
    await p.goto(url);
    await action("nav:utilities");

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
