const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 568 },
      reducedMotion: "reduce",
    });
    await p.goto("file://" + require("path").resolve("../outputs/Hvosty.html"));
    await p.locator("[data-guide=skip]").click();
    const examples = await p.evaluate(() => {
      const times = [
        "07:50",
        "09:00",
        "10:45",
        "13:00",
        "14:45",
        "16:00",
        "18:10",
      ];
      const ls = times.map((time, i) => ({
        ...daily(day)[0],
        id: "pair" + i,
        time,
        end: time,
      }));
      ls[3].end = "14:20";
      ls[4].end = "15:55";
      data.lessons = ls;
      const cases = [];
      function capture(lesson) {
        const count = Object.keys(pairReactions).length;
        const seen = new Set();
        for (let i = 0; i < count; i++) {
          pairDetail(lesson);
          const caption = document.querySelector(".pair-joke b").innerText;
          if (seen.has(caption)) break;
          seen.add(caption);
          if (dialog.scrollWidth > dialog.clientWidth + 1) throw Error(caption);
          cases.push(caption);
        }
      }
      ls.forEach(capture);
      data.lessons = ls.slice(0, 6);
      capture(ls[5]);
      data.lessons = ls.slice(0, 4).concat(ls[5]);
      capture(ls[5]);
      return [...new Set(cases)];
    });
    console.log(examples.length, examples);
    assert.equal(examples.length, 22);
  } finally {
    await b.close();
  }
})();
