import { line, type Pong } from "./game";
import { addresses, rods } from "./outline";

// What the outline shows for a given match. It only reads the game, so it can
// never change how a hit is judged. Brightness here is as seen, from 0 to 1.
type RGB = [number, number, number];
const players: RGB[] = [
  [1, 0.1, 0.72],
  [0.05, 0.66, 1],
];
const warm: RGB = [1, 0.8, 0.6],
  white: RGB = [1, 0.93, 0.84];
const mix = (a: RGB, b: RGB, t: number) =>
  a.map((v, i) => v + (b[i] - v) * t) as RGB;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const bump = (x: number, w: number) => Math.exp(-((x / w) ** 2));
// Horizontal centre of a game address on the wall.
export const lineX = (index: number) =>
  ((index + 0.5) / line.pixels - 0.5) * line.span;

const tubes = rods();
const end = 5.3;
const points = addresses(tubes).map(([x, y, z], i) => ({
  x,
  y,
  z,
  grain: Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1,
}));

export class Sweep {
  readonly rows = tubes;
  readonly frame = new Uint8Array(points.length * 3);
  private level = new Float32Array(this.frame.length);
  private goal = new Float32Array(this.frame.length);
  private hits: { at: number; side: number; perfect: boolean }[] = [];
  private last = 0;
  private returns = 0;
  private perfects = 0;
  private phase = "idle";
  private since = 0;

  // Calm keeps the colours and the score but drops travelling light.
  constructor(private readonly calm = false) {}

  tick(now: number, game: Pong) {
    const dt = Math.max(0, now - this.last);
    this.last = now;
    if (game.phase !== this.phase) {
      // The score reveal passes through game_over without a pause.
      const scoring = this.phase === "game_over" && game.phase === "score";
      this.phase = game.phase;
      if (!scoring) this.since = now;
    }
    const returns = game.good + game.perfect;
    if (returns > this.returns)
      this.hits.push({
        at: now,
        side: 1 - game.target,
        perfect: game.perfect > this.perfects,
      });
    this.returns = returns;
    this.perfects = game.perfect;
    this.hits = this.hits.filter((h) => now - h.at < 1800);
    this.paint(now, game);
    // Light rises quickly and falls slowly, which hides the steps of the ball.
    const slow = this.calm ? 9 : 1;
    const up = 1 - Math.exp(-dt / (45 * slow)),
      down = 1 - Math.exp(-dt / (190 * slow));
    let changed = false;
    for (let i = 0; i < this.frame.length; i++) {
      const d = this.goal[i] - this.level[i];
      this.level[i] += d * (d > 0 ? up : down);
      const v = Math.round(this.level[i]);
      if (v === this.frame[i]) continue;
      this.frame[i] = v;
      changed = true;
    }
    return changed;
  }

  private paint(now: number, game: Pong) {
    const { calm, goal } = this;
    const age = (now - this.since) / 1000,
      seconds = now / 1000;
    const winner = players[1 - game.target];
    // Counted from the end where the ball got away.
    const away = game.target ? 1 : -1;
    const breath = 0.5 - 0.5 * Math.cos((2 * Math.PI * (now % 2600)) / 2600);
    const ball = lineX(game.head);
    const tint = mix(white, game.ball.map((v) => v / 255) as RGB, 0.7);
    points.forEach(({ x, y, z, grain }, i) => {
      let r = 0,
        g = 0,
        b = 0;
      const add = (c: RGB, f: number) => {
        r += c[0] * f;
        g += c[1] * f;
        b += c[2] * f;
      };
      const drift = calm
        ? 0.5
        : 0.5 + 0.5 * Math.sin(x * 0.7 + y * 0.5 + z * 0.4 - seconds * 0.8);
      if (game.phase === "idle") {
        add(warm, 0.32 + 0.26 * drift);
        // The ends breathe in step with the players' markers.
        const near = clamp((Math.abs(x) - 3.6) / 1.6);
        add(players[Number(x > 0)], near * (0.12 + 0.4 * breath));
      } else if (game.phase === "rally") {
        add(warm, 0.23 + 0.05 * drift);
        // A slice through the whole box, level with the ball on the line.
        const behind = (ball - x) * (game.target ? 1 : -1);
        const slice =
          behind > 0 ? Math.exp(-behind / 0.75) : bump(behind, 0.38);
        if (!calm) add(tint, slice * 0.9);
      } else if (game.phase === "point_flash" || game.phase === "game_over") {
        // The ball has left the line. Its light runs through the outline to the
        // far end, in the winner's colour. One pass, never a strobe.
        const past = calm ? 3 : x * away - (end - age * 11);
        add(warm, 0.16);
        if (past > 0)
          add(winner, (0.3 + 0.8 * Math.exp(-past * 0.35)) * clamp(1.9 - age));
        if (!calm) add(white, 0.9 * bump(past, 0.4));
      } else {
        // The winner's colour fills the box while the line counts the score.
        const full = game.phase === "applause";
        const fill = full ? 2 : (age / 2.25) * 1.15;
        const lit = calm ? 1 : clamp((fill - (end + x * away) / (2 * end)) * 8);
        const leave = full ? clamp((3 - age) * 1.6) : 1;
        add(warm, 0.2);
        add(winner, lit * leave * (0.55 + 0.25 * drift));
        if (full && !calm)
          add(
            white,
            leave *
              0.8 *
              Math.max(0, Math.sin(seconds * (2 + 2 * grain) + grain * 40)) **
                8,
          );
      }
      if (!calm)
        for (const { at, side, perfect } of this.hits) {
          const t = (now - at) / 1000;
          const run = Math.abs(x - (side ? end : -end)) - t * 9;
          add(
            perfect ? white : players[side],
            (perfect ? 1.2 : 0.95) *
              Math.exp(-1.5 * t) *
              (run > 0 ? bump(run, 0.45) : Math.exp(run / 1.1)),
          );
        }
      // The shaders raise each value to 0.65. Undo that here.
      const at = i * 3;
      goal[at] = 255 * clamp(r) ** 1.54;
      goal[at + 1] = 255 * clamp(g) ** 1.54;
      goal[at + 2] = 255 * clamp(b) ** 1.54;
    });
  }
}
