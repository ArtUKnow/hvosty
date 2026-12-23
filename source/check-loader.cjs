const fs = require("fs"),
  http = require("http"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const buf = fs.readFileSync("dist/offline.html");
  const server = http.createServer((req, res) => {
    if (req.url === "/favicon.ico") return res.writeHead(204).end();
    if (req.url === "/broken")
      return res
        .writeHead(200, { "Content-Type": "text/html" })
        .end(buf.subarray(0, 32000));
    if (req.url === "/fast")
      return res.writeHead(200, { "Content-Type": "text/html" }).end(buf);
    res.writeHead(200, {
      "Content-Type": "text/html",
      "Content-Length": buf.length,
    });
    let i = 0;
    function send() {
      if (res.destroyed) return;
      res.write(buf.subarray(i, i + 32768));
      i += 32768;
      if (i >= buf.length) return res.end();
      setTimeout(send, 100);
    }
    send();
  });
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = "http://127.0.0.1:" + server.address().port;
    await Promise.all(
      [
        [390, 844],
        [1440, 900],
        [320, 568],
        [667, 320],
      ].map(async ([width, height]) => {
        const p = await b.newPage({
          viewport: { width, height },
          reducedMotion: width === 320 ? "reduce" : "no-preference",
        });
        const err = [];
        p.on("pageerror", (e) => err.push(e.message));
        await p.goto(url, { waitUntil: "commit" });
        await p.locator("#boot-fur").waitFor({ state: "visible" });
        await p.screenshot({ path: "start-" + width + ".png" });
        await p.waitForFunction(
          () =>
            Number(
              document
                .querySelector("#boot-progress")
                ?.getAttribute("aria-valuenow"),
            ) >= 40,
        );
        console.log(
          width,
          await p.evaluate(() => [
            document
              .querySelector("#boot-progress")
              .getAttribute("aria-valuenow"),
            document
              .querySelector("#boot-panel")
              .getBoundingClientRect()
              .toJSON(),
          ]),
        );
        await p.screenshot({ path: "loader-" + width + ".png" });
        await p.locator("#boot").waitFor({ state: "detached", timeout: 8500 });
        await p.locator("main:not([inert]) .home-grid").waitFor();
        await p.locator("[data-a=add]").click();
        await p.locator("dialog[open] .cross").click();
        assert.deepEqual(err, []);
        await p.close();
      }),
    );
    const p = await b.newPage();
    await p.goto(url + "/broken");
    await p.locator("#boot-retry").waitFor({ timeout: 1500 });
    await p.route("**/broken", (r) =>
      r.fulfill({ contentType: "text/html", body: buf }),
    );
    await p.locator("#boot-retry").click();
    await p.locator("main:not([inert]) .home-grid").waitFor();
    await p.locator("main:not([inert]) .start-tasks").waitFor({ timeout: 4000 });
    const time = Date.now();
    await p.goto(url + "/fast");
    await p.locator("main:not([inert]) .start-tasks").waitFor({ timeout: 3000 });
    console.log("Retry OK. Fast render in ms:", Date.now() - time);
  } finally {
    server.close();
    await b.close();
  }
})();
