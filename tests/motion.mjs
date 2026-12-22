import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { build } from "vite";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: "src/motion.ts", formats: ["es"] } },
});
const { Walker } = await import(
  "data:text/javascript," + encodeURIComponent(result[0].output[0].code)
);
function setup(x = 0, z = 10, draft = false) {
  const walker = new Walker();
  const p = new Vector3(x, 1.57, z);
  const step = (seconds, ...keys) => {
    const pressed = new Set(keys);
    for (let i = 0; i < Math.round(seconds * 120); i++)
      walker.move(p, 0, pressed, draft, 1 / 120);
  };
  return { walker, p, step };
}
test("a jump has one apex, landing compression and a settled eye", () => {
  const { walker, p, step } = setup();
  walker.jump();
  step(0.325);
  assert.ok(Math.abs(p.y - 2.31) < 0.01);
  walker.jump();
  step(0.34);
  assert.ok(p.y < 1.57);
  step(0.4);
  assert.equal(p.y, 1.57);
  assert.equal(walker.moving, false);
  walker.jump();
  step(0.1);
  walker.reset(1.59);
  step(0.1);
  assert.equal(p.y, 1.59);
});
test("sprint, diagonal speed, wall slide, stairs and quayside", () => {
  const a = setup(),
    b = setup(),
    c = setup();
  a.step(1, "KeyW");
  b.step(1, "KeyW", "KeyD");
  c.step(1, "KeyW", "ShiftLeft");
  assert.ok(10 - c.p.z > 1.8 * (10 - a.p.z));
  assert.ok(Math.abs(Math.hypot(b.p.x, 10 - b.p.z) - (10 - a.p.z)) < 0.001);
  c.walker.jump();
  c.step(1, "KeyW", "ShiftLeft");
  assert.ok(c.p.z >= 1.76 && c.p.z < 1.81);
  c.step(0.5, "KeyW", "KeyD");
  assert.ok(c.p.x > 0.5 && c.p.z >= 1.76);
  const stairs = setup(1, -5);
  stairs.step(2, "KeyS");
  assert.ok(stairs.p.z <= -3);
  stairs.step(3, "KeyW");
  assert.ok(stairs.p.z >= -6.68);
});
test("walk all four sides in either lighting mode", () => {
  for (const draft of [true, false]) {
    const { p, step } = setup(6, 4, draft);
    for (const [key, distance, x, z] of [
      ["KeyA", 12, -6, 4],
      ["KeyW", 9, -6, -5],
      ["KeyD", 12, 6, -5],
      ["KeyS", 9, 6, 4],
    ]) {
      step(distance / 3, key);
      step(0.5);
      assert.ok(p.distanceTo(new Vector3(x, 1.57, z)) < 0.02);
    }
  }
});
test("a diagonal sprint into the trailer corner can reverse out", () => {
  const walker = new Walker();
  const p = new Vector3(11.02, 1.57, 8.755);
  for (const key of ["KeyW", "KeyS"]) {
    const keys = new Set([key, "ShiftLeft"]);
    for (let frame = 0; frame < 120; frame++) {
      walker.move(p, 0.674, keys, true, 1 / 60);
      assert.ok(
        Math.abs(p.x) >= 5.43 || Math.abs(p.z) >= 1.76,
        p.toArray().join(", "),
      );
    }
  }
  assert.ok(p.x > 8 && p.z > 5);
});
