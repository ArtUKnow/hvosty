const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const url = process.argv[2] || "http://127.0.0.1:18548/";
const account = "tester_" + crypto.randomBytes(8).toString("hex"),
  password = crypto.randomBytes(18).toString("hex");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    const page = async () => {
      const p = await b.newPage({ viewport: { width: 390, height: 844 } });
      p.setDefaultTimeout(16000);
      p.on("pageerror", (err) => errors.push(err.message));
      await p.goto(url, { timeout: 35000 });
      await p.locator("#boot").waitFor({ state: "detached" });
      return p;
    };
    const p = await page(),
      c = (a) =>
        p
          .locator('[data-cloud="' + a + '"]')
          .first()
          .click(),
      a = (s) =>
        p
          .locator('[data-a="' + s + '"]')
          .first()
          .click(),
      f = (k, v) => p.locator('[name="' + k + '"]').fill(v),
      submit = () => p.locator("form .primary").click(),
      sync = async () => {
        await p.waitForFunction(() => !saving);
        assert.equal(await p.evaluate(() => failed), null);
      },
      shot = async (name) => {
        await p.waitForTimeout(260);
        await p.screenshot({ path: name + ".png" });
      };
    const choose = async () => {
      await p.selectOption("[name=faculty]", { label: "Институт №3" });
      await p.selectOption("[name=course]", { label: "3" });
      await p.selectOption("[name=group]", { label: "М3О-309БВ-24" });
    };
    await c("demo");
    await p.locator("[data-guide=skip]").click();
    await p.locator(".avatar").waitFor();
    const q = await page();
    await q.locator("[data-cloud=demo]").click();
    await q.locator("[data-guide=skip]").click();
    await q.locator(".avatar").waitFor();
    assert.notEqual(
      await q.evaluate(() => account.uid),
      await p.evaluate(() => account.uid),
    );
    await a("settings");
    await p.check("input[value=dog]");
    await a("close");
    await sync();
    await p.locator(".tick").first().click();
    await a("close");
    await sync();
    await p.reload({ timeout: 30000 });
    await p.locator("body.dog .avatar").waitFor();
    assert.equal(await p.evaluate(() => finished().length), 4);
    assert.equal(await q.evaluate(() => finished().length), 3);
    await a("nav:plan");
    await c("pick");
    await choose();
    await submit();
    await p.locator(".group-link", { hasText: "М3О-309БВ-24" }).waitFor();
    await shot("mai-plan");
    const n = await p.evaluate(() => data.lessons.filter((l) => l.mai).length);
    console.log("MAI", n);
    assert(n > 0);
    if (!(await p.locator(".lesson").count())) await p.locator(".near").click();
    await p.locator(".lesson").first().click();
    await p.locator(".from-mai").waitFor();
    await shot("mai-pair");
    await a("close");
    await sync();
    await a("settings");
    await c("reset");
    await c("resetOK");
    await p.locator("[data-guide=skip]").click();
    await p.locator(".banner").waitFor();
    assert.equal(await p.evaluate(() => finished().length), 3);
    await a("settings");
    await c("exit");
    await p.locator(".entry").waitFor();
    await q.locator(".avatar").click();
    await q.locator("[data-cloud=exit]").click();
    await q.locator(".entry").waitFor();
    console.log("demo isolation, persistence, refresh, reset, logout OK");
    if (process.argv[3] !== "demo") {
      await c("signup");
      await choose();
      await p.check("input[value=dog]");
      await shot("register-mai");
      await f("login", account);
      await f("password", password);
      await submit();
      await p.locator("[data-guide=next]").click();
      await p.locator("body.dog .avatar").waitFor();
      assert.equal(await p.evaluate(() => data.tasks.length), 0);
      assert.equal(await p.evaluate(() => data.lessons.length), n);
      await p.locator(".banner [data-a=add]").click();
      await f("title", "Прототип к защите");
      await f("subject", "Дизайн интерфейсов");
      await submit();
      await sync();
      await a("settings");
      await c("exit");
      await p.locator(".entry").waitFor();
      await f("login", account);
      await f("password", password);
      await submit();
      await p.locator("body.dog .avatar").waitFor();
      assert.equal(
        await p.locator(".hero-task").first().innerText(),
        "Прототип к защите",
      );
      await a("settings");
      await p.check("input[value=cat]");
      await a("close");
      await sync();
      await p.reload({ timeout: 30000 });
      await p.locator(".avatar").waitFor();
      assert.equal(await p.evaluate(() => data.pet), "cat");
      await a("settings");
      await c("exit");
      await p.locator(".entry").waitFor();
      console.log("registered account login, timetable, task, pet OK");
    }
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
