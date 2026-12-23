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
      a = (name) => click('[data-a="' + name + '"]'),
      g = (name) => click('[data-guide="' + name + '"]');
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
    await p.waitForSelector(".entry");
    await p.waitForSelector("#boot", { state: "detached" });
    await shot("login");
    await click("[data-cloud=signup]");
    await p.waitForSelector("select[name=faculty]:enabled");
    await shot("register");
    await click("[data-cloud=enter]");
    await click("[data-cloud=demo]");
    await p.waitForSelector(".walk");
    for (const width of [320, 375, 390, 820, 1440]) {
      await p.setViewportSize({ width, height: width > 800 ? 900 : 844 });
      await shot("step1-" + width);
    }
    await g("dog");
    await shot("dog-guide");
    await p.setViewportSize({ width: 390, height: 844 });
    await g("next");
    await shot("step2");
    await g("back");
    assert.equal(
      await p.getAttribute("[data-guide=dog]", "aria-pressed"),
      "true",
    );
    await g("next");
    await g("next");
    await shot("step3");
    await g("task");
    await p.waitForSelector(".detail");
    assert.match(await p.innerText(".detail"), /Лабораторная/);
    await shot("task");
    await a("close");
    await sync();
    await p.reload({ timeout: 45000 });
    await p.waitForSelector("body.dog .banner");
    assert.equal(await p.locator(".walk").count(), 0);
    await shot("doghome");
    await p.setViewportSize({ width: 1440, height: 940 });
    await shot("dogdesk");
    await p.setViewportSize({ width: 320, height: 680 });
    await a("settings");
    await shot("profile");
    await g("replay");
    await g("next");
    await g("connect");
    await p.selectOption("[name=faculty]", { label: "Институт №3" });
    await p.selectOption("[name=course]", { label: "3" });
    await p.selectOption("[name=group]", { label: "М3О-309БВ-24" });
    await shot("group");
    await g("next");
    await p.waitForSelector("[data-guide=lesson]");
    assert.equal(await p.evaluate(() => account.group), "М3О-309БВ-24");
    await g("lesson");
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
    await a("settings");
    await g("replay");
    await g("skip");
    await sync();
    assert.equal(await p.evaluate(() => data.tasks.length), 8);
    await a("settings");
    await click("[data-cloud=exit]");
    await p.waitForSelector(".entry");
    assert.deepEqual(errors, []);
    console.log(
      "PASS demo, onboarding, persistence, replay, MAI, homework, filters, date, locked meme, logout",
    );
  } finally {
    await b.close();
  }
})();
