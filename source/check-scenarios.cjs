const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = process.argv[2] || "http://127.0.0.1:18548/";
const output = process.argv[3];

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    if (output) fs.mkdirSync(output, { recursive: true });
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    const on = (selector) => page.locator(selector).first();
    const click = (selector) => on(selector).click();
    const act = (a) => click(`[data-a="${a}"]`);
    const fill = (name, value) => page.fill(`dialog [name="${name}"]`, value);
    const submit = () => click("dialog form[data-kind] .primary");
    async function shot(name) {
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open], main"),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
        name,
      );
      if (output) await page.screenshot({ path: `${output}/${name}.png` });
    }
    await page.route("**/api/groups", (route) => route.abort());
    await page.goto(url);
    await page.waitForSelector("#boot", { state: "detached" });
    await act("nav:stats");
    await shot("first-week");
    await click(".quiet-week .new-task");
    await fill("title", "Отчёт по оптике");
    await fill("customSubject", "Физика");
    await shot("task-form");
    await click(".add-description");
    await fill("note", "Собрать график и выводы в один PDF");
    await shot("task-description");
    await fill("date", await page.evaluate(() => shift(-1)));
    await submit();
    await page.waitForSelector(".sync-invite");
    assert.equal(await page.evaluate(() => tab), "tasks");
    await click('[data-cloud="later"]');
    await act("filter:late");
    await click(".task");
    await click('[data-a^="later:"]');
    await shot("move");
    await click('[data-a^="move:"]');
    assert.equal(await page.evaluate(() => filter), "todo");
    assert.equal(
      await page.evaluate(() => data.tasks[0].date === shift(1)),
      true,
    );
    await act("filter:late");
    await shot("no-overdue");
    assert.equal(await page.locator('[data-a="filter:todo"]').count(), 1);
    await act("filter:todo");
    await click(".tick");
    await shot("all-done");
    const reaction = page.locator(".progress + .task-reaction");
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await reaction.locator("h2").innerText(), "Хвостов нет");
    assert.equal(await reaction.locator("button").count(), 2);
    assert.equal(await reaction.locator(".link").innerText(), "Вернуть в работу");
    await page.setViewportSize({ width: 1440, height: 900 });
    const panel = await reaction.boundingBox();
    const progress = await page.locator(".progress").boundingBox();
    assert.equal(panel.x, progress.x);
    assert.equal(panel.width, progress.width);
    assert(panel.y >= progress.y + progress.height);
    await shot("task-reaction");
    await page.setViewportSize({ width: 390, height: 844 });
    await click('.task-reaction [data-a^="done:"]');
    assert.equal(await reaction.count(), 0);
    await page.waitForSelector(".task");
    await click(".task");
    await click('dialog [data-a^="done:"]');
    assert.equal(await page.locator("dialog[open], .toast.visible").count(), 0);
    assert(await reaction.isVisible());
    await act("dismiss-reaction");
    assert.equal(await reaction.count(), 0);
    await act("filter:done");
    await click(".tick");
    await act("nav:home");
    await click(".group-link");
    await page.waitForSelector('[data-cloud="groups"]');
    await shot("mai-unavailable");
    await click(".manual-pair");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".manual-pair");
    await click(".manual-pair");
    await fill("subject", "Оптика");
    await fill("room", "Лаб. 32");
    await fill("teacher", "Соколова А. В.");
    await submit();
    await page.reload();
    await page.waitForSelector(".lesson");
    assert.match(await page.innerText(".lesson"), /Оптика/);
    await act("edit-schedule");
    assert(await on('dialog [data-cloud="pick"]').isVisible());
    await act("close");
    await click(".lesson");
    await click(".homework");
    assert.equal(await page.inputValue('[name="customSubject"]'), "Оптика");
    await fill("title", "Построить график");
    await submit();
    await page.waitForSelector(".task-rows");
    assert.equal(await page.locator(".task-rows .row").count(), 2);
    await act("nav:tasks");
    await page.waitForSelector(".tasks");
    assert.equal(await page.locator(".tasks .task").count(), 2);
    await click(".sign-in");
    await shot("guest-login");
    await click('[data-cloud="signup"]');
    await page.waitForSelector(".register [data-cloud=groups]");
    await page.unroute("**/api/groups");
    await click(".register [data-cloud=groups]");
    await page.waitForSelector(".register [name=faculty]:enabled");
    await shot("transfer");
    await click('[data-cloud="back"]');
    await page.reload();
    await page.waitForSelector(".task-rows");
    assert.equal(await page.locator(".task-rows .row").count(), 2);
    await act("settings");
    await shot("demo-settings");
    await act("reset-demo");
    await shot("demo-reset");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => data.tasks.length), 2);
    assert.deepEqual(errors, []);
    console.log(
      "PASS first task, reschedule, undo, manual lesson without MAI, homework, guest records",
    );
  } finally {
    await browser.close();
  }
})();
