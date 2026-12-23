const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url =
  process.argv[2] || "file://" + require("path").resolve("dist/offline.html");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.goto(url, { timeout: 30000 });
    await require("./test-fixture.cjs")(p);
    await p.locator("main:not([inert])").waitFor();
    const freeDay = p.locator(".days .free-day").first();
    const color = (element) =>
      element.evaluate((el) => getComputedStyle(el).color);
    assert.equal(await color(freeDay), "rgb(177, 40, 40)");
    await freeDay.click();
    assert.equal(
      await color(p.locator(".days .chosen .free-day")),
      "rgb(255, 186, 186)",
    );
    assert.equal(
      await color(p.locator(".days .chosen b")),
      "rgb(255, 255, 255)",
    );
    assert.equal(await p.innerText(".plan .empty b"), "Пар нет");
    await p.locator(".days .today").click();
    const open = async (i) => {
      await p.locator(".lesson").nth(i).click();
      await p.locator(".pair-joke img").evaluate((img) => img.decode());
      await p.waitForTimeout(230);
      return p.locator(".pair-joke b").innerText();
    };
    const close = () => p.locator(".cross").click();
    const saveShot = async (name) => {
      assert(
        await p
          .locator("dialog")
          .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      );
      await p.screenshot({ path: name + ".png" });
    };
    assert.deepEqual(await p.locator(".lesson-kind").allTextContents(), [
      "ЛК",
      "ЛР",
      "ПЗ",
      "ПЗ",
    ]);
    assert.deepEqual(
      await p.evaluate(() =>
        [
          "Лабораторные работы",
          "Лабораторная работа",
          "Лекция, Семинар",
          "Зачёт",
        ].map(lessonKind),
      ),
      ["ЛР", "ЛР", "ЛК, ПЗ", "Зачёт"],
    );
    for (const i of [0, 1, 2, 3]) {
      const msg = await open(i);
      console.log(i, msg);
      if (i === 0) assert.equal(msg, "Нифига себе, 9 утра!");
      await saveShot("pair" + i);
      await close();
      assert.notEqual(await open(i), msg);
      await close();
    }
    for (const [width, height] of [
      [1440, 900],
      [320, 568],
      [667, 320],
      [375, 667],
    ]) {
      await p.setViewportSize({ width, height });
      await open(0);
      await saveShot("schedule-" + width);
      await close();
    }
    await open(0);
    await p.locator('[data-a="meme:peng"]').click();
    await p.locator(".reaction").waitFor();
    await close();
    await open(0);
    await p.locator('[data-a^="editpair:"]').click();
    await p.fill('[name="time"]', "08:00");
    await p.locator("form .primary").click();
    assert((await open(0)).includes("петухи"));
    await close();
    const add = async (start, end) => {
      await p.click(".edit-schedule");
      await p.locator('[data-a="newpair"]').click();
      for (const [k, v] of Object.entries({
        time: start,
        end,
        subject: "Теория вероятностей",
        room: "А-200",
      }))
        await p.fill('[name="' + k + '"]', v);
      await p.locator("form .primary").click();
    };
    await add("19:00", "20:00");
    assert((await open(4)).includes("смена"));
    await close();
    await add("17:45", "18:45");
    assert((await open(4)).includes("окно"));
    await close();
    assert((await open(3)).includes("дату"));
    await close();
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
