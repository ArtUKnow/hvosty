const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = process.argv[2] || "http://127.0.0.1:18548/";
const output = process.argv[3];
const baseline = process.argv[4];
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    if (output) fs.mkdirSync(output, { recursive: true });
    async function run(old) {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(e.message));
      if (old)
        await p.route(url, (r) =>
          r.fulfill({ contentType: "text/html", path: baseline }),
        );
      const click = (sel) => p.locator(sel).first().click(),
        a = (x) => click('[data-a="' + x + '"]'),
        g = (x) => click('[data-guide="' + x + '"]'),
        c = (x) =>
          click((x === "pick" ? "dialog " : "") + '[data-cloud="' + x + '"]');
      const shot = async (n) => {
        if (output && !old) {
          await p.waitForTimeout(140);
          await p.screenshot({ path: output + "/" + n + ".png" });
        }
      };
      const survey = async (name) => {
        const encounters = await p.evaluate(() => {
          const owner = document.querySelector("dialog[open]") || document;
          return [...owner.querySelectorAll("button")]
            .filter((b) => b.getClientRects().length && !b.disabled)
            .map(
              (b) =>
                b.dataset.a ||
                b.dataset.cloud ||
                b.dataset.guide ||
                b.textContent.trim(),
            );
        });
        const duplicates = encounters.filter(
          (id, i) => encounters.indexOf(id) !== i,
        );
        console.log(
          old ? "before" : "after",
          name,
          encounters.length,
          duplicates.join(","),
        );
        if (!old) assert.deepEqual(duplicates, [], name);
      };
      await p.goto(url, { timeout: 45000 });
      if (old) {
        await c("demo");
        await g("next");
        await g("next");
        await survey("step3");
        await g("next");
      } else await require("./test-fixture.cjs")(p);
      await p.waitForSelector(old ? ".banner" : ".task-rows");
      await survey("home390");
      await shot("home390");
      await p.setViewportSize({ width: 1440, height: 940 });
      await survey("home1440");
      await shot("home1440");
      await p.setViewportSize({ width: 320, height: 680 });
      if (old) await a("nav:plan");
      await a("week:7");
      await a("week:7");
      await a("week:7");
      await survey("free-day");
      await shot("empty-plan");
      await a("nav:home");
      if (old) await a("nav:plan");
      await click(".lesson");
      await survey("pair");
      const joke = await p.innerText(".pair-joke b");
      if (!old) {
        await click(".homework");
        await shot("homework320");
        await a("back");
        assert.equal(await p.innerText(".pair-joke b"), joke);
        await click('[data-a^="editpair:"]');
        await p.keyboard.press("Escape");
        assert.equal(await p.innerText(".pair-joke b"), joke);
        await click('[data-a^="droppair:"]');
        await survey("delete-pair");
        await a("back");
        assert.equal(await p.innerText(".pair-joke b"), joke);
      }
      await a("meme:peng");
      await survey("meme");
      await shot("pair-meme");
      if (!old) {
        await a("back");
        assert.equal(await p.innerText(".pair-joke b"), joke);
      }
      await a("close");
      await a("nav:tasks");
      await a("filter:late");
      await survey("late");
      await a("filter:todo");
      await click(".task");
      const title = await p.innerText(".detail h2");
      await click('[data-a^="remove:"]');
      await survey("delete-task");
      await shot("remove");
      if (!old) {
        await p.keyboard.press("Escape");
        assert.equal(await p.innerText(".detail h2"), title);
        await click('[data-a^="later:"]');
        await a("back");
        assert.equal(await p.innerText(".detail h2"), title);
        await click('[data-a^="edit:"]');
        await p.fill("input[name=title]", "Изменение без сохранения");
        await a("back");
        assert.equal(await p.innerText(".detail h2"), title);
        await a("close");
      } else await a("close");
      await a("settings");
      await survey("profile");
      if (!old) {
        await c("pick");
        await a("back");

        assert.equal(await p.locator(".settings").count(), 1);
        await a("close");
        await a("nav:memes");
        await survey("memes");
        await a("nav:stats");
        await survey("stats");
        await a("nav:home");
        await p.setViewportSize({ width: 390, height: 844 });
        for (let n = 0; n < 4; n++) {
          await click(".task-rows .tick");
          await a("dismiss-reaction");
        }
        await survey("all-done");
        await shot("all-done");
        assert.equal(await p.locator('[data-a="add"]').count(), 1);
        await a("settings");
      }
      if (old) await c("exit");
      else await a("close");
      await p.close();
    }
    if (baseline) await run(true);
    await run(false);
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await browser.close();
  }
})();
