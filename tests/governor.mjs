import test from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: "src/governor.ts", formats: ["es"] } },
});
const { Governor, steps } = await import(
  "data:text/javascript," + encodeURIComponent(result[0].output[0].code)
);
// A renderer whose frame time follows the pixel count, with a vsync floor.
function run(governor, full, seconds, floor = 1000 / 60) {
  const scales = [];
  for (let t = 0; t < seconds * 1000;) {
    const cost = Math.max(floor, full * governor.scale ** 2);
    governor.sample(cost);
    scales.push(governor.scale);
    t += cost;
  }
  return scales;
}
test("a fast device keeps the full resolution", () => {
  const g = new Governor();
  assert.ok(run(g, 9, 30).every((s) => s === 1));
});
test("a slow device settles within a second at a rate that holds", () => {
  const g = new Governor();
  run(g, 45, 2);
  assert.ok(45 * g.scale ** 2 < 21, String(g.scale));
  assert.ok(g.scale > steps.at(-1));
});
test("a single hitch or a hidden tab changes nothing", () => {
  const g = new Governor();
  run(g, 10, 5);
  for (const dt of [900, 120, 60, 16, 5000]) g.sample(dt);
  run(g, 10, 5);
  assert.equal(g.level, 0);
});
test("resolution returns after load passes and does not hunt", () => {
  const g = new Governor();
  run(g, 60, 3);
  assert.ok(g.level > 0);
  run(g, 9, 60);
  assert.equal(g.scale, 1);
  // Right at the limit, probing upwards becomes rarer instead of oscillating.
  const steady = new Governor();
  run(steady, 30, 60);
  const later = run(steady, 30, 120);
  const changes = later.filter((s, i) => i && s !== later[i - 1]).length;
  assert.ok(changes <= 8, String(changes));
});

test("the opening level fits the measured frame and leaves room to return", () => {
  for (const [cost, holds] of [
    [3, 1],
    [14, 1],
    [30, 0.6],
    [500, steps.at(-1)],
  ]) {
    const g = new Governor();
    g.start(cost);
    assert.equal(g.scale, holds, String(cost));
  }
});

test("frequent late frames lower the resolution even when the median holds", () => {
  const g = new Governor();
  for (let i = 0; i < 24 * 8; i++) g.sample(i % 3 ? 16.7 : 33.4);
  assert.ok(g.level > 0);
  const occasional = new Governor();
  for (let i = 0; i < 24 * 40; i++) occasional.sample(i % 12 ? 16.7 : 33.4);
  assert.equal(occasional.level, 0);
});
