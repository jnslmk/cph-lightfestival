import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { build } from "vite";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: "src/game.ts", formats: ["es"] } },
});
const { Pong } = await import(
  "data:text/javascript," + encodeURIComponent(result[0].output[0].code)
);
test("Fusion oracle matches every RGB byte, ball, lives, judgement and cue", async () => {
  const idle = [0, 1, 649, 1300, 1950, 2599, 2600, 9999];
  const timelines = [[[-1, ...idle]]];
  // Same clock on both sides. Sample either side of all four distance boundaries.
  for (const time of [1849, 1850, 1962, 1963, 2000, 2037, 2038, 2150, 2151]) {
    timelines.push([
      [0, null],
      [1000, 0],
      [time, 1],
      [time + 1, null],
      [time + 499, null],
      [time + 500, null],
    ]);
  }
  for (const events of [
    new Map(),
    new Map([
      [2000, 1],
      [3400, 0],
      [5340, 1],
    ]),
    new Map([[1900, 1]]),
  ]) {
    timelines.push(
      Array.from({ length: 1601 }, (_, i) => [
        i * 20,
        events.get(i * 20) ?? null,
      ]),
    );
  }
  const expected = (
    await new Promise((resolve, reject) => {
      const child = execFile(
        "python3",
        ["-B", "tests/fusion.py"],
        { maxBuffer: 8000000, timeout: 15000 },
        (error, stdout) => (error ? reject(error) : resolve(stdout)),
      );
      child.stdin.end(JSON.stringify(timelines));
    })
  )
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row));
  let index = 0;
  for (const timeline of timelines) {
    const cues = [];
    const game = new Pong((c) => cues.push(c));
    function compare(now, edge) {
      game.tick(now, edge);
      const ref = expected[index++];
      const actual = {
        phase: game.phase,
        frame: [...game.frame],
        cues: cues.splice(0),
      };
      for (const field of [
        "lives",
        "head",
        "target",
        "good",
        "perfect",
        "ball",
      ])
        if (field in ref) actual[field] = game[field];
      assert.deepEqual(actual, ref, "snapshot " + index + " at " + now + " ms");
    }
    if (timeline[0][0] === -1) {
      for (const t of idle) compare(t);
      continue;
    }
    game.start(0);
    for (const [now, edge] of timeline) {
      compare(now, edge);
      if (game.phase === "game_over") {
        for (let i = 0; i < 3; i++) compare(now + 750 * i);
        for (let i = 0; i < 20; i++) compare(now + 2250 + 150 * i);
        game.tick(now + 5250);
        assert.equal(game.phase, "idle");
        break;
      }
    }
  }
  assert.equal(index, expected.length);
  console.log(index, "matched Fusion frames");
});
test("idle, attract match, human takeover and interruption", () => {
  const cues = [];
  const game = new Pong(
    (...args) => cues.push(args),
    () => 0.3,
  );
  game.tick(599999);
  assert.equal(game.phase, "idle");
  game.tick(600000);
  assert.equal(game.demo, true);
  game.tick(602000);
  assert.equal(game.good, 1);
  game.tick(602001, 0, true);
  game.tick(602500, undefined, true);
  assert.equal(game.demo, true);
  game.tick(602501, undefined, true);
  assert.equal(game.demo, false);
  assert.equal(game.good, 0);
  assert.deepEqual(cues, [
    ["hit", 0.3],
    ["hit", 0.3],
    ["hit", 1],
  ]);
  const misses = new Pong(
    () => {},
    () => 0,
  );
  misses.tick(600000);
  for (let i = 1; i <= 5; i++) {
    misses.tick(600000 + (i - 1) * 3700 + 2200);
    misses.tick(600000 + i * 3700);
  }
  assert.equal(misses.phase, "idle");
  misses.tick(620000, 0, true);
  misses.tick(620400);
  misses.tick(620500, 0, true);
  assert.equal(misses.phase, "idle");
  misses.tick(621000, undefined, true);
  assert.equal(misses.phase, "rally");
});
