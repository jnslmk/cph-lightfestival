import test from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";
const result = await build({
  configFile: false,
  logLevel: "error",
  build: { write: false, lib: { entry: "src/seats.ts", formats: ["es"] } },
});
const { benches, parts } = await import(
  "data:text/javascript," + encodeURIComponent(result[0].output[0].code)
);
const span = ({ at, size }, axis) => [
  at[axis] - size[axis] / 2,
  at[axis] + size[axis] / 2,
];
const overlap = (a, b, axis) =>
  Math.min(span(a, axis)[1], span(b, axis)[1]) -
  Math.max(span(a, axis)[0], span(b, axis)[0]);

test("no two bench parts intersect, which would make shared faces flicker", () => {
  for (const bench of benches) {
    const list = parts(bench);
    list.forEach((a, i) =>
      list.slice(i + 1).forEach((b) => {
        const label = JSON.stringify([a, b]);
        assert.ok(
          [0, 1, 2].some((axis) => overlap(a, b, axis) < 1e-6),
          "intersecting " + label,
        );
      }),
    );
  }
});
test("benches rest on the paving and stay clear of each other", () => {
  for (const bench of benches)
    assert.ok(
      Math.abs(Math.min(...parts(bench).map((p) => span(p, 1)[0]))) < 1e-9,
    );
  benches.forEach((a, i) =>
    benches.slice(i + 1).forEach((b) => {
      const clear =
        Math.abs(a.x - b.x) > 0.6 ||
        Math.abs(a.z - b.z) > (a.length + b.length) / 2 + 0.05;
      assert.ok(clear, JSON.stringify([a, b]));
    }),
  );
});
