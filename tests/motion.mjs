import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { build } from "vite";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: "src/motion.ts", formats: ["es"] } },
});
const { Walker, duoShift } = await import(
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
test("the crate, table and door step stop the visitor but leave a way round", () => {
  for (const [x, z, key, inside] of [
    [-6.7, -5, "KeyS", (p) => p.z > -1.75],
    [-8.3, -5, "KeyS", (p) => p.z > -3.8],
    [-6.2, 0, "KeyD", (p) => p.x > -5.75],
  ]) {
    const { p, step } = setup(x, z);
    step(3, key, "ShiftLeft");
    assert.ok(!inside(p), p.toArray().join(", "));
  }
  const { p, step } = setup(-6.05, -5);
  step(3, "KeyS");
  assert.ok(p.z > 3);
});
test("a diagonal sprint into the trailer corner can reverse out", () => {
  for (const draft of [true, false]) {
    const walker = new Walker();
    const p = new Vector3(11.02, 1.57, 8.755);
    // The proposal puts the festival pair behind this corner. Step round them.
    for (const key of draft ? ["KeyW", "KeyD", "KeyS"] : ["KeyW", "KeyS"]) {
      const keys = new Set([key, "ShiftLeft"]);
      for (let frame = 0; frame < 120; frame++) {
        walker.move(p, 0.674, keys, draft, 1 / 60);
        assert.ok(
          Math.abs(p.x) >= 5.43 || Math.abs(p.z) >= 1.76,
          p.toArray().join(", "),
        );
      }
    }
    assert.ok(p.x > 8 && p.z > 4, p.toArray().join(", "));
  }
});

test("all four beds start at ground jump height and flex only on landing", () => {
  for (const draft of [false, true]) {
    for (const [i, x] of [-1.6, 1.45, 4.5, 7.55].entries()) {
      const { walker, p, step } = setup(x + 0.3, 5.4, draft);
      const bed = walker.beds[i];
      walker.jump();
      step(0.325);
      assert.ok(Math.abs(p.y - 2.31) < 0.01);
      assert.ok(walker.beds.every((other) => !other.moving));
      step(0.41);
      assert.ok(bed.offset < -0.23 && bed.offset >= -0.25);
      assert.ok(bed.x > 0 && bed.z < 0);
      assert.equal(p.y, 1.57 + bed.offset);
      assert.ok(walker.beds.every((other) => other === bed || !other.moving));
      step(0.13);
      assert.ok(p.y > 1.57 && bed.offset > 0);
      const overshoot = bed.offset;
      step(0.08);
      assert.ok(bed.offset < 0 && -bed.offset < overshoot);
      step(5);
      assert.equal(bed.offset, 0);
      assert.equal(walker.moving, false);
      assert.equal(p.y, 1.57);
    }
  }
});

test("the timing cue matches the boost from descent through compression on slow frames", () => {
  for (const [press, timed] of [
    [0.25, false],
    [0.35, false],
    [0.4, true],
    [0.61, true],
    [0.7, true],
    [0.77, false],
  ]) {
    const { walker, p } = setup(1.45, 5.63);
    const advance = (dt) => {
      while (dt > 0) {
        walker.move(p, 0, new Set(), false, Math.min(0.15, dt));
        dt -= 0.15;
      }
    };
    walker.jump();
    advance(press);
    assert.equal(walker.canPump, timed);
    walker.jump();
    assert.equal(walker.canPump, false);
    advance(1.03 - press);
    if (timed) assert.ok(p.y > 2.6);
    else assert.ok(p.y > 1.85 && p.y < 1.9);
  }
});

test("consecutive timed landings build height to a cap and reset cleanly", () => {
  const { walker, p, step } = setup(7.55, 5.63);
  walker.jump();
  const peaks = [];
  for (let bounce = 0; bounce < 7; bounce++) {
    let peak = 0;
    for (let frame = 0; frame < 250; frame++) {
      const last = p.y;
      step(1 / 120);
      peak = Math.max(peak, p.y - 1.57);
      if (p.y < last && p.y < 2.2 && peak > 0.7) {
        walker.jump();
        break;
      }
    }
    peaks.push(peak);
  }
  assert.ok(Math.abs(peaks[0] - 0.74) < 0.01);
  assert.ok(Math.abs(peaks[1] - 1.65) < 0.01);
  assert.ok(peaks[1] < peaks[2] && peaks[2] < peaks[3] && peaks[3] < peaks[4]);
  assert.ok(peaks.slice(4).every((h) => h > 3.92 && h < 3.95));
  step(0.14);
  assert.ok(walker.beds[3].moving);
  walker.reset(1.52);
  step(1);
  assert.equal(p.y, 1.52);
  assert.equal(walker.moving, false);
  assert.equal(walker.beds[3].offset, 0);
});

test("jumping onto a bed uses the landing location and a timed input", () => {
  for (const timed of [false, true]) {
    const { walker, p, step } = setup(4.5, 7.1);
    walker.jump();
    step(0.54, "KeyW");
    if (timed) walker.jump();
    step(0.2);
    assert.ok(walker.beds[2].offset < -0.2);
    step(0.55);
    assert.ok(timed ? p.y > 3.15 : p.y < 1.7);
  }
});

test("walking across, jumping from the rim and steering out do not trap the visitor", () => {
  const walk = setup(-3, 5.63);
  walk.step(4, "KeyD");
  assert.ok(walk.p.x > 8.5 && walk.walker.beds.every((bed) => !bed.moving));
  for (const [x, z] of [
    [-0.8, 5.63],
    [-1.6, 6.7],
  ]) {
    const rim = setup(x, z);
    rim.walker.jump();
    rim.step(0.325);
    assert.ok(Math.abs(rim.p.y - 2.31) < 0.01);
  }
  const { walker, p, step } = setup(-1.6, 5.63);
  walker.jump();
  step(0.4);
  step(0.6, "KeyS");
  step(1);
  assert.ok(p.z > 6.82);
  assert.equal(p.y, 1.57);
  assert.equal(walker.moving, false);
});

test("a foot over the rim counts, but the gaps and outside corners stay pavement", () => {
  for (const [dx, dz, catches] of [
    [0.98, 0, true],
    [-0.98, 0, true],
    [0, 1.25, true],
    [0, -1.25, true],
    [0.92, 1.18, true],
    [1, 1.26, false],
    [1.12, 0, false],
    [0, 1.4, false],
    [1.52, 0, false],
  ]) {
    const { walker, p, step } = setup(1.45 + dx, 5.63 + dz);
    walker.jump();
    step(0.45);
    walker.jump();
    step(0.28);
    assert.equal(walker.beds[1].moving, catches);
    step(0.58);
    assert.ok(Math.abs(p.y - (catches ? 3.22 : 1.57)) < 0.02);
  }
});

test("steering over the rim during compression preserves a hit, then lands on pavement", () => {
  const { walker, p, step } = setup(4.5, 6.8);
  walker.jump();
  step(0.5);
  walker.jump();
  step(0.17);
  assert.ok(walker.beds[2].moving);
  step(0.35, "KeyS");
  assert.ok(p.z > 7.3 && p.y > 2.5);
  step(1.5);
  assert.equal(walker.moving, false);
  assert.equal(p.y, 1.57);
});

test("the camera stops at each trophy visitor and can back away in either mode", () => {
  for (const draft of [true, false]) {
    for (const [x, z] of [
      [3.05, 3.4],
      [3.72, 2.98],
    ]) {
      const { p, step } = setup(x + (draft ? duoShift : 0), 6, draft);
      step(1, "ShiftLeft", "KeyW");
      assert.ok(p.z >= z + 0.41 && p.z < z + 0.46);
      step(1, "KeyS");
      assert.ok(p.z > 5);
    }
  }
});

test("approaching the raised elbow or jumping toward the cup stops outside the arm", () => {
  for (const draft of [true, false]) {
    const shift = draft ? duoShift : 0;
    const { p, step, walker } = setup(2.62 + shift, 4.2, draft);
    step(0.35, "KeyW");
    assert.ok(p.z > 3.93 && p.z < 3.97);
    walker.jump();
    step(0.25, "ShiftLeft", "KeyW");
    assert.ok(p.y > 2.1);
    assert.ok(Math.hypot(p.x - shift - 2.67, p.z - 3.7) >= 0.24);
    step(0.75, "KeyS");
    assert.ok(p.z > 5);
  }
});

test("the player stands stop the visitor in the proposal and are absent in 2025", () => {
  for (const x of [-3, 3])
    for (const draft of [true, false]) {
      const { p, step } = setup(x, 6.3, draft);
      step(1, "KeyW");
      if (draft) assert.ok(p.z >= 5.65 && p.z < 5.71, String(p.z));
      else assert.ok(p.z < 4.5);
      step(1.5, "KeyS");
      assert.ok(p.z > 6.3);
    }
});

test("a visitor standing where the proposal puts something can walk off", () => {
  for (const [x, z] of [
    [-3, 5.32],
    [3.02, 5.25],
    [3.07 + duoShift, 3.42],
    [3.72 + duoShift, 3.1],
    // Between the two figures, where their outlines overlap.
    [2.834 + duoShift, 3.677],
    [4.52, 3.63],
  ]) {
    // Some ways lead through the obstacle. At least two must lead out.
    const free = ["KeyW", "KeyS", "KeyA", "KeyD"].filter((key) => {
      const { p, step } = setup(x, z, true);
      step(1.5, key);
      return Math.hypot(p.x - x, p.z - z) > 1;
    });
    assert.ok(free.length >= 2, `from ${x}, ${z}: ${free.join() || "none"}`);
  }
});
