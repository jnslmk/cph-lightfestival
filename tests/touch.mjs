import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.setDefaultTimeout(180000);
  await page.goto(
    process.env.URL ?? "http://localhost:4173/cph-lightfestival/",
  );
  await page.waitForSelector("canvas[data-pose]");
  const pose = () =>
    page.evaluate(() =>
      JSON.parse(document.querySelector("canvas").dataset.pose),
    );
  const home = await pose();
  assert.equal(await page.locator("#left").innerText(), "Left");
  assert.equal(await page.locator("#right").innerText(), "Right");
  // Freeze only the arcade and walking clock. Keep animation frames and actual
  // touch delivery running, even on a slow software renderer.
  await page.evaluate(() => {
    window.now = performance.now();
    performance.now = () => window.now;
  });
  const advance = (ms) =>
    page.evaluate((ms) => {
      window.now += ms;
      return new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    }, ms);
  await page.tap("#play");
  await advance(2000);
  await page.tap("#right");
  await advance(1494);
  await page.tap("#left");
  assert.equal(await page.locator("output").getAttribute("data-returns"), "2");
  await page.tap("#knocked");
  assert.equal(
    await page.locator("#knocked").getAttribute("aria-pressed"),
    "true",
  );
  await page.tap("#study");
  assert.equal(await page.locator("section").isHidden(), true);

  const session = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints });
  const box = await page.locator("#move").boundingBox();
  const thumb = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  const finger = { x: 150, y: 250, id: 2 };
  await touch("touchStart", thumb);
  await touch("touchStart", thumb, finger);
  const forward = { ...thumb, y: thumb.y - 45 };
  await touch("touchMove", forward, { ...finger, x: 220 });
  await advance(230);
  await touch("touchEnd");
  const moved = await pose();
  assert.ok(moved[2] < home[2] - 0.3);
  assert.notDeepEqual(moved.slice(3), home.slice(3));
  assert.equal(
    await page.evaluate(() => document.pointerLockElement === null),
    true,
  );
  await advance(500);
  const released = await pose();
  await advance(500);
  assert.deepEqual(await pose(), released);

  await page.tap("#jump");
  await advance(300);
  assert.ok((await pose())[1] > home[1] + 0.4);
  await page.focus("select");
  await page.selectOption("select", "0");
  await advance(50);
  assert.deepEqual(await pose(), home);
  // A touchscreen laptop can switch straight back to keyboard shortcuts.
  await page.keyboard.press("m");
  assert.equal(
    await page.locator("#pong").getAttribute("aria-pressed"),
    "true",
  );
  for (const [width, height] of [
    [320, 568],
    [320, 480],
    [390, 844],
    [568, 320],
    [740, 360],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await advance(50);
    assert.equal(await page.evaluate(() => innerWidth), width);
    const issues = await page.evaluate(() => {
      const bad = [];
      if (document.documentElement.scrollWidth > innerWidth)
        bad.push("overflow");
      for (const el of document.querySelectorAll(
        "header button, select, section button, #move, #jump",
      )) {
        const { x, y, width: w, height: h } = el.getBoundingClientRect();
        if (
          w < 44 ||
          h < 44 ||
          x < 0 ||
          y < 0 ||
          x + w > innerWidth ||
          y + h > innerHeight ||
          !el.contains(document.elementFromPoint(x + w / 2, y + h / 2))
        )
          bad.push(el.id || el.tagName);
      }
      if (
        document.elementFromPoint(innerWidth / 2, innerHeight / 2).tagName !==
        "CANVAS"
      )
        bad.push("scene covered");
      return bad;
    });
    assert.deepEqual(
      issues,
      [],
      width + "x" + height + ": " + issues.join(", "),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Touch controls, camera, installation modes and phone layouts passed.",
  );
} finally {
  await browser.close();
}
