import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const root = ".codex-tmp/" + (process.argv[2] || "play");
mkdirSync(root, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (!r.ok()) errors.push(r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.setDefaultTimeout(60000);
  await p.addInitScript(() => {
    window.notes = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const samples = this.buffer.getChannelData(0);
      window.notes.push({
        length: this.buffer.length,
        pitch: this.playbackRate.value,
        running: this.context.state,
        signal: samples.some((x) => Math.abs(x) > 0.01),
      });
      return start.apply(this, args);
    };
  });
  await p.goto(process.env.URL ?? "http://localhost:4173/cph-lightfestival/");
  await p.waitForSelector("canvas[data-pose]");
  const shot = (n) => p.screenshot({ path: root + "/" + n + ".png" });
  const phase = (s) =>
    p.waitForFunction(
      (s) => document.querySelector("output").dataset.phase === s,
      s,
    );
  await p.waitForSelector("text=Demo (hold F to join)");
  // The first gesture both frees the sound and takes over from the demo.
  await p.keyboard.press("Enter");
  await p.waitForSelector("text=3 – 3 lives");
  await p.waitForTimeout(500);
  await shot("rally");
  const hit = async (key, head, returns) => {
    await p.waitForFunction(
      ({ head, key }) => {
        const n = Number(document.querySelector("output").dataset.head);
        return key === "j" ? n >= head : n <= head;
      },
      { head, key },
    );
    await p.keyboard.press(key);
    assert.equal(
      await p.locator("output").getAttribute("data-returns"),
      String(returns),
    );
  };
  await hit("j", 61, 1);
  await hit("f", 11, 2);
  const picture = await shot("return");
  await phase("point_flash");
  await shot("point");
  await phase("score");
  await shot("score");
  await phase("applause");
  await phase("idle");
  await shot("idle");
  // The harbour must stay behind the live line while only the line is redrawn.
  const wall = await p.evaluate(async (png) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext("2d");
    g.drawImage(image, 0, 0);
    return [...g.getImageData(200, 480, 1, 1).data];
  }, picture.toString("base64"));
  assert.ok(wall[0] > 15 && wall[1] > 15 && wall[2] > 15, wall.join());
  const notes = await p.evaluate(() => window.notes);
  console.log("Web Audio", notes);
  assert.ok(
    notes.every(
      (n) =>
        n.signal &&
        n.running === "running" &&
        n.pitch >= 0.899 &&
        n.pitch <= 1.101,
    ),
  );
  assert.equal(new Set(notes.map((n) => n.length)).size, 4);
  assert.equal(notes.length, 13);
  // Advance through the unattended interval without waiting ten real minutes.
  await p.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 600000;
  });
  await p.waitForSelector("text=Demo (hold F to join)");
  await p.keyboard.down("f");
  await p.waitForSelector("text=Restart");
  await p.keyboard.up("f");
  await p.setViewportSize({ width: 1920, height: 1080 });
  await p.waitForTimeout(3000);
  await p.keyboard.press("Enter");
  await phase("rally");
  console.log(
    "Stationary Pong at 1080p",
    await p.evaluate(async () => {
      const times = [],
        heads = new Set();
      for (let i = 0; i < 91; i++) {
        times.push(
          await new Promise((resolve) => requestAnimationFrame(resolve)),
        );
        heads.add(document.querySelector("output").dataset.head);
      }
      const ms = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return {
        fps: 90000 / (times.at(-1) - times[0]),
        median: ms[45],
        p95: ms[85],
        heads: heads.size,
      };
    }),
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(2000);
  await p.keyboard.press("Enter");
  await p.waitForTimeout(750);
  await shot("mobile-pong");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
