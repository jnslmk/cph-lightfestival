import test from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
async function load(entry) {
  const result = await build({
    configFile: false,
    logLevel: "error",
    build: { write: false, lib: { entry, formats: ["es"] } },
  });
  return import(
    "data:text/javascript," + encodeURIComponent(result[0].output[0].code)
  );
}
const [
  outline,
  fixtures,
  { Sweep, lineX },
  { Pong, line },
  { stand, stations },
] = await Promise.all(
  ["outline", "fixtures", "sweep", "game", "stand"].map((n) =>
    load(`src/${n}.ts`),
  ),
);
const rods = outline.rods();
const { body } = outline;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const at = ([a, b], t) => a.map((v, i) => v + (b[i] - v) * t);
// Closest distance between two segments, by clamping the two free parameters.
function gap([a, b], [c, d]) {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c);
  const [uu, uv, vv] = [dot(u, u), dot(u, v), dot(v, v)];
  const [uw, vw] = [dot(u, w), dot(v, w)];
  const clamp = (x) => Math.min(1, Math.max(0, x));
  let s = clamp((uv * vw - vv * uw) / Math.max(1e-9, uu * vv - uv * uv));
  const t = clamp((uv * s + vw) / vv);
  s = clamp((uv * t - uw) / uu);
  return Math.hypot(...sub(at([a, b], s), at([c, d], t)));
}
const samples = rods.flatMap(({ a, b }) =>
  [0, 0.25, 0.5, 0.75, 1].map((t) => at([a, b], t)),
);

test("the outline needs no more tubes than 2025 left, at their own length", () => {
  const old = fixtures.faces.flatMap(fixtures.tubes);
  assert.ok(rods.length <= old.length, rods.length + " of " + old.length);
  assert.ok(rods.length >= old.length - 2);
  for (const { a, b } of rods)
    assert.ok(Math.abs(outline.span(a, b) - fixtures.tubeLength) < 1e-6);
});
test("the outline hugs the container without touching it, the tyres or itself", () => {
  let far = 0;
  for (const [x, y, z] of samples) {
    const out = Math.hypot(
      Math.max(0, Math.abs(x) - body.x),
      Math.max(0, y - body.high, body.low - y),
      Math.max(0, Math.abs(z) - body.z),
    );
    assert.ok(out > 0.06, [x, y, z].join());
    far = Math.max(far, out);
    // Tyres reach 1.37 m from the centre line.
    if (Math.abs(x) < 1 && y < 1) assert.ok(Math.abs(z) > 1.4);
    assert.ok(y > 0.2);
  }
  assert.ok(far < 0.6, "reach " + far.toFixed(2) + " m");
  // End caps reach 14 mm past each lit tube.
  rods.forEach((p, i) =>
    rods
      .slice(i + 1)
      .forEach((q) => assert.ok(gap([p.a, p.b], [q.a, q.b]) > 0.036)),
  );
});
test("both doors stay free", () => {
  for (const [x, y, z] of samples) {
    // Glazed entrance under its raised hatch, and the service door that swings out.
    assert.ok(!(z < 0 && Math.abs(x) < 1.75 && y < 3.15), [x, y, z].join());
    assert.ok(!(x < -5 && Math.abs(z) < 0.55 && y < 2.95), [x, y, z].join());
  }
});
test("both players see the whole line past the outline and the stands", () => {
  const solid = [
    ...rods.map(({ a, b }) => [[a, b], 0.03]),
    ...stations.map(({ x, z }) => [
      [
        [x, 0, z],
        [x, stand.height, z],
      ],
      stand.width / 2,
    ]),
  ];
  for (const { x, z } of stations)
    for (const eye of [1.2, 1.4, 1.6, 1.8])
      for (let i = 0; i < line.pixels; i++) {
        const ray = [
          [x, eye, z + stand.back],
          [lineX(i), line.height, 1.28],
        ];
        for (const [part, size] of solid)
          assert.ok(gap(ray, part) > size, `eye ${eye} at ${x}, address ${i}`);
      }
});

const points = outline.addresses(rods);
const mean = (frame) => frame.reduce((n, v) => n + v, 0) / frame.length;
function play(calm, presses, until, each) {
  const game = new Pong(),
    sweep = new Sweep(calm);
  game.start(0);
  for (let now = 0; now <= until; now += 16) {
    game.tick(now, presses.get(now));
    sweep.tick(now, game);
    each(now, game, sweep);
  }
}
const centre = (frame, floor = 0) => {
  let sum = 0,
    all = 0;
  points.forEach(([x], i) => {
    const v =
      Math.max(0, frame[i * 3] + frame[i * 3 + 1] + frame[i * 3 + 2] - floor) **
      2;
    sum += v * x;
    all += v;
  });
  return sum / all;
};
test("a slice of light follows the ball and a return answers from that end", () => {
  const seen = {};
  play(false, new Map([[2000, 1]]), 2100, (now, game, { frame }) => {
    if ([640, 1008, 1600].includes(now))
      seen[now] = [centre(frame, 250), lineX(game.head)];
    if ([1984, 2096].includes(now)) seen[now] = [centre(frame), mean(frame)];
  });
  for (const now of [640, 1008, 1600])
    assert.ok(Math.abs(seen[now][0] - seen[now][1]) < 0.9, String(seen[now]));
  assert.ok(seen[2096][0] > 3 && seen[2096][1] > seen[1984][1] * 1.1);
});
test("a miss runs once through the outline in the winner's colour", () => {
  const seen = {};
  play(false, new Map(), 4200, (now, game, { frame }) => {
    if (game.phase !== "point_flash") return;
    seen.start ??= now;
    if (now - seen.start === 256) seen.early = centre(frame, 200);
    if (now - seen.start === 1008) seen.late = Array.from(frame);
  });
  // The right player missed, so it starts at the right in the left's magenta.
  assert.ok(seen.early > 2.5, String(seen.early));
  const [r, g, b] = [0, 1, 2].map((c) =>
    mean(seen.late.filter((_, i) => i % 3 === c)),
  );
  assert.ok(r > 2 * g && b > g, [r, g, b].join());
});
test("reduced motion keeps the light from travelling", () => {
  let far = 0;
  play(true, new Map(), 20000, (now, game, { frame }) => {
    if (now > 2000 && game.phase !== "idle")
      far = Math.max(far, Math.abs(centre(frame)));
  });
  assert.ok(far < 0.5, "centre moved to " + far.toFixed(2));
  // The ball crosses half the line between these frames.
  let early;
  play(true, new Map(), 1920, (now, game, { frame }) => {
    if (now === 960) early = Array.from(frame);
    if (now === 1920)
      frame.forEach((v, i) => assert.ok(Math.abs(v - early[i]) < 8));
  });
});
test("the outline never strobes, even when the line flashes", () => {
  for (const calm of [false, true]) {
    const levels = [];
    play(calm, new Map([[2000, 1]]), 24000, (now, game, { frame }) =>
      levels.push(mean(frame)),
    );
    // Count swings of more than a tenth of full output, in any second.
    const swings = [];
    let turn = levels[0],
      up = true;
    levels.forEach((v, i) => {
      if (up ? v > turn : v < turn) turn = v;
      else if (Math.abs(v - turn) > 25) {
        swings.push(i * 16);
        up = !up;
        turn = v;
      }
    });
    for (const t of swings)
      assert.ok(swings.filter((s) => s >= t && s < t + 1000).length <= 3);
  }
});
