import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const root = ".codex-tmp/" + (process.argv[2] || "after");
mkdirSync(root, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text());
    }
  });
  p.on("response", (r) => {
    if (!r.ok()) errors.push(r.url());
  });
  p.on("requestfailed", (r) => errors.push(r.url()));
  p.setDefaultTimeout(90000);
  await p.goto(process.env.URL ?? "http://localhost:4173/cph-lightfestival/");
  await p.waitForSelector("canvas[data-pose]");
  const pose = () => p.locator("canvas[data-pose]").getAttribute("data-pose");
  const shot = async (n) => {
    await p.waitForTimeout(450);
    await p.screenshot({ path: root + "/" + n + ".png" });
  };
  // The page opens on Pong, with a demo match behind both stands.
  const pressed = (id) => p.locator(id).getAttribute("aria-pressed");
  assert.deepEqual(
    await p
      .locator("header nav button")
      .allTextContents()
      .then((items) => items.map((item) => item.trim().replace(/\s+/g, " "))),
    ["3D Pong", "Knocked", "Sparks Will Fly 2025"],
  );
  assert.equal(await pressed("#pong"), "true");
  assert.equal(await pressed('[data-view="0"]'), "true");
  await p.waitForSelector("text=Demo · hold F to join");
  await shot("first");
  await p.keyboard.press("2");
  await shot("player");
  const player = await pose();
  await p.keyboard.press("m");
  assert.equal(await pressed("#knocked"), "true");
  assert.equal(await p.locator("section").isVisible(), true);
  await p.keyboard.press("Enter");
  await p.waitForSelector("text=Restart");
  await p.waitForFunction(
    () => Number(document.querySelector("output").dataset.head) > 20,
  );
  await shot("knocked");
  assert.equal(await pose(), player);
  await p.keyboard.press("m");
  assert.equal(await pressed("#study"), "true");
  assert.equal(await p.locator("section").isHidden(), true);
  const head = await p.locator("output").getAttribute("data-head");
  for (const [i, n] of ["01", "07", "11"].entries()) {
    await p.keyboard.press(String(i + 3));
    await shot(n);
  }
  assert.equal(await p.locator("output").getAttribute("data-head"), head);
  await p.keyboard.press("4");
  await p.waitForFunction(
    () => JSON.parse(document.querySelector("canvas").dataset.pose)[2] === 10,
  );
  const start = await pose();
  await p.keyboard.press("m");
  assert.equal(await pressed("#pong"), "true");
  assert.equal(await p.locator("section").isVisible(), true);
  await shot("pong");
  assert.equal(await pose(), start);
  await p.keyboard.press("Space");
  await p.waitForFunction(
    () => JSON.parse(document.querySelector("canvas").dataset.pose)[1] > 1.8,
  );
  await p.waitForFunction(
    (pose) => document.querySelector("canvas").dataset.pose === pose,
    start,
  );
  await p.keyboard.press("Enter");
  await p.waitForSelector("text=Restart");
  await p.locator("#study").click();
  await p.keyboard.down("Shift");
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => JSON.parse(document.querySelector("canvas").dataset.pose)[2] < 1.92,
  );
  await p.keyboard.up("w");
  await p.keyboard.up("Shift");
  const z = JSON.parse(await pose())[2];
  assert.ok(z >= 1.76 && z < 1.92);
  await shot("near");
  await p.keyboard.press("r");
  await p.waitForFunction(
    () => JSON.parse(document.querySelector("canvas").dataset.pose)[0] === -0.9,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  assert.deepEqual(errors, []);
  if (process.argv[2] !== "before") {
    await p.setViewportSize({ width: 1920, height: 1080 });
    await p.waitForTimeout(1300);
    console.log(
      await p.evaluate(async () => {
        const gl = document.querySelector("canvas").getContext("webgl2");
        // Force fresh frames on slow devices that cache a still view. A one-pixel
        // readback waits for the full scene to finish, including the glare pass.
        const frames = [];
        const pixel = new Uint8Array(4);
        for (let i = 0; i < 6; i++) {
          document.querySelector('[data-view="0"]').click();
          await new Promise((resolve) =>
            requestAnimationFrame(() => {
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
              resolve();
            }),
          );
          frames.push(performance.now());
        }
        const ms = frames
          .slice(1)
          .map((t, i) => t - frames[i])
          .sort((a, b) => a - b);
        return {
          gpu: gl.getParameter(
            gl.getExtension("WEBGL_debug_renderer_info")
              .UNMASKED_RENDERER_WEBGL,
          ),
          fullSceneFps: 5000 / (frames.at(-1) - frames[0]),
          median: ms[2],
          intervals: ms,
          bytes: performance
            .getEntriesByType("resource")
            .concat(performance.getEntriesByType("navigation"))
            .reduce((n, r) => n + r.transferSize, 0),
        };
      }),
    );
    await p.keyboard.down("a");
    console.log(
      "Continuous movement",
      await p.evaluate(async () => {
        const times = [];
        for (let i = 0; i < 14; i++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          times.push(performance.now());
        }
        return {
          width: document.querySelector("canvas").width,
          fps: 10000 / (times.at(-1) - times[3]),
        };
      }),
    );
    await p.keyboard.up("a");
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
}
