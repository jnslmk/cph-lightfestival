import test from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: "src/game.ts", formats: ["es"] } },
});
const { Pong } = await import(
  "data:text/javascript," + encodeURIComponent(result[0].output[0].code)
);
test("ignored early beam, perfect return, opposing return", () => {
  const game = new Pong();
  game.start();
  game.press(1);
  assert.equal(game.target, 1);
  game.tick(2.7);
  game.press(1);
  assert.equal(game.target, 0);
  assert.equal(game.boost, 1.3);
  game.tick(2 / (1.03 * 1.3));
  game.press(0);
  assert.equal(game.target, 1);
});
test("miss awards opponent and clock freezes result", () => {
  const game = new Pong();
  game.start();
  for (let n = 0; n < 31; n++) game.tick(0.1);
  assert.deepEqual(game.points, [1, 0]);
  for (let n = 0; n < 600; n++) game.tick(0.1);
  assert.equal(game.time, 0);
  const score = game.points.slice();
  game.tick(10);
  game.press(1);
  assert.deepEqual(game.points, score);
  game.start();
  assert.deepEqual(game.points, [0, 0]);
});
