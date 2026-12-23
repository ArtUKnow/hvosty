const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const url = process.argv[2] || "http://127.0.0.1:18548/";
const login = "tester_" + crypto.randomBytes(8).toString("hex"),
  fullName = "Жукова Александра Петровна",
  password = crypto.randomBytes(18).toString("hex");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const errors = [];
  try {
    const open = async () => {
      const page = await b.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      page.on("pageerror", (err) => errors.push(err.message));
      page.setDefaultTimeout(12000);
      await page.goto(url);
      await page.waitForSelector("main:not([inert]) .start-plan");
      return page;
    };
    const p = await open();
    const submit = () => p.click("form .primary");
    const credentials = async () => {
      if (await p.isVisible(".register")) {
        await p.waitForSelector(".register [name=faculty]:enabled");
        if (!(await p.inputValue(".register [name=group]"))) {
          await p.selectOption(".register [name=faculty]", { label: "8" });
          await p.selectOption(".register [name=course]", "4");
          await p.selectOption(".register [name=group]", "М8О-407Б-23");
        }
        await p.fill(".register [name=fullName]", fullName);
      }
      await p.fill("[name=login]", login);
      await p.fill("[name=password]", password);
      await submit();
    };
    const logout = async () => {
      await p.click(".avatar");
      assert.equal(await p.locator("[data-a=reset-demo]").count(), 0);
      await p.click("[data-cloud=exit]");
      await p.waitForSelector(".sign-in");
    };
    const add = async (title) => {
      await p.click("[data-a=add]");
      await p.fill("[name=title]", title);
      await p.fill("[name=customSubject]", "Физика");
      await submit();
    };
    assert.equal(await p.locator("[data-a=newpair]").count(), 0);
    assert.equal(await p.locator("nav [aria-current]").innerText(), "Главная");
    await p.click('[data-a="week:7"]');
    const chosenDate = await p.evaluate(() => day);
    await p.click(".group-link");
    await p.waitForSelector("[name=faculty]:enabled");
    await p.selectOption("[name=faculty]", { label: "8" });
    await p.selectOption("[name=course]", { label: "4" });
    await p.selectOption("[name=group]", { label: "М8О-407Б-23" });
    await submit();
    await p.click(".edit-schedule");
    await p
      .locator("dialog [data-cloud=pick]", { hasText: "М8О-407Б-23" })
      .click();
    await p.waitForSelector("[name=group]:enabled");
    assert.equal(await p.inputValue("[name=group]"), "М8О-407Б-23");
    await p.click("dialog [data-a=back]");
    assert.equal(await p.evaluate(() => day), chosenDate);
    await p.click("[data-a=newpair]");
    assert.equal(await p.inputValue("dialog [name=date]"), chosenDate);
    await p.fill("[name=subject]", "Математика");
    await p.fill("[name=room]", "Личная пара");
    await p.fill("[name=teacher]", "Иванов Иван Иванович");
    await p.fill("[name=type]", "Семинар");
    await submit();
    const personal = p.locator(".lesson", { hasText: "Личная пара" });
    assert.equal(await personal.locator(".lesson-kind").innerText(), "ПЗ");
    assert.equal(
      await personal.locator(".lesson-info small").innerText(),
      "Иванов Иван Иванович",
    );
    await p.click('[data-a="nav:home"]');
    await add("Задание до регистрации");
    await p.waitForSelector(".sync-invite");
    await p.click(".task-rows .tick");
    await p.click(".task-reaction .cross");
    const before = { ...(await p.evaluate(() => personalState())), fullName };
    const maiCount = await p.evaluate(
      () => data.lessons.filter((l) => l.mai).length,
    );
    assert(maiCount > 0);
    assert.equal(before.lessons.length, 1);
    assert(before.tasks[0].done);
    await p.click(".sign-in");
    await p.click(".swap");
    await p.waitForSelector(".register [name=group]:enabled");
    assert.equal(await p.inputValue(".register [name=group]"), "М8О-407Б-23");
    await credentials();
    await p.waitForSelector(".avatar");
    assert.deepEqual(await p.evaluate(() => personalState()), before);
    assert.equal(await p.evaluate(() => data.lessons.length), maiCount + 1);
    assert.equal(await p.evaluate(() => account.group), "М8О-407Б-23");
    const quick = p.locator(".group-switch select");
    const peer = (await quick.locator("option").allTextContents()).find(
      (name) => name !== "М8О-407Б-23",
    );
    await quick.selectOption(peer);
    await p.waitForFunction((name) => account.group === name, peer);
    assert.deepEqual(await p.evaluate(() => personalState()), before);
    assert.equal(await p.locator("dialog[open]").count(), 0);
    await logout();
    await p.waitForSelector(".start-plan");
    const q = await open();
    await add("Запись гостя");
    await p.click(".sync-invite [data-cloud=signup]");
    await credentials();
    await p.waitForSelector(".auth-error:not(:empty)");
    await p.click(".auth-back");
    assert.equal(await p.innerText(".task-rows .tname b"), "Запись гостя");
    await p.click(".sign-in");
    await credentials();
    await p.waitForSelector(".avatar");
    assert.equal(await p.evaluate(() => account.group), peer);
    assert.deepEqual(await p.evaluate(() => personalState()), before);
    await add("Задание аккаунта");
    await p.waitForFunction(() => !saving);
    assert.equal(await p.evaluate(() => failed), null);
    await p.reload();
    await p.waitForSelector(".avatar");
    assert.equal(await p.innerText(".task-rows .tname b"), "Задание аккаунта");
    assert.equal(await q.evaluate(() => data.tasks.length), 0);
    await logout();
    assert.equal(await p.innerText(".task-rows .tname b"), "Запись гостя");
    assert.deepEqual(errors, []);
    console.log(
      "PASS guest, MAI, registration, transfer, duplicate login, account isolation, persistence, logout",
    );
  } finally {
    await b.close();
  }
})();
