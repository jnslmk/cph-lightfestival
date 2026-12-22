// The supplied Fusion PongManager judges continuous distance. Only the LED
// projection rounds the position. All times here are integer arcade milliseconds.
export const line = { pixels: 70, span: 5, width: 0.01, height: 1.65 };
export type Cue = "hit" | "perfect" | "miss" | "applause" | "chime";
type Phase =
  "idle" | "rally" | "point_flash" | "game_over" | "score" | "applause";
type RGB = [number, number, number];
const white: RGB = [255, 255, 255],
  gold: RGB = [200, 140, 0];
const colors: RGB[] = [
  [255, 0, 255],
  [0, 200, 255],
];
const lives = 3,
  half = Math.floor(line.pixels / 2),
  step = Math.floor(half / lives);
const fade = [1, 0.5, 0.22, 0.1, 0.04];
const inset = Math.round((line.pixels - 1) * 0.1);
const markers = [inset + 1, line.pixels - 2 - inset];

// Python round() selects the even integer on an exact tie.
function round(x: number) {
  const lower = Math.floor(x);
  return x - lower === 0.5 && lower % 2 === 0 ? lower : Math.round(x);
}

export class Pong {
  phase: Phase = "idle";
  demo = false;
  lives = [lives, lives];
  target = 1;
  head = 0;
  ball = white;
  perfect = 0;
  good = 0;
  frame = new Uint8Array(line.pixels * 3);
  private since = 0;
  private hold: number | null = null;
  private speed = 1;
  private travel = 2000;
  private autoMiss = false;
  private revealed = 0;
  private feedback: { side: number; at: number; color: RGB }[] = [];

  constructor(
    private readonly play: (cue: Cue, volume: number) => void = () => {},
    private readonly random = Math.random,
  ) {}

  private cue(c: Cue) {
    this.play(c, this.demo ? 0.3 : 1);
  }
  start(now: number, demo = false) {
    this.demo = demo;
    this.hold = null;
    this.perfect = this.good = this.revealed = 0;
    this.lives = [lives, lives];
    this.feedback = [];
    this.serve(0, now);
    this.draw(now);
  }
  private serve(side: number, now: number) {
    this.speed = 1;
    this.ball = white;
    this.begin(side, now, false);
    this.cue("hit");
  }
  private begin(side: number, now: number, perfect: boolean) {
    this.phase = "rally";
    this.target = 1 - side;
    this.head = markers[side];
    this.autoMiss = false;
    this.since = now;
    this.travel = Math.max(1, round(2000 / (this.speed * (perfect ? 1.3 : 1))));
  }
  private rally(now: number, pressed?: number) {
    const receiver = this.target,
      from = markers[1 - receiver],
      to = markers[receiver];
    const direction = Math.sign(to - from);
    const pos = Math.min(
      line.pixels - 1,
      Math.max(
        0,
        from +
          direction * (now - this.since) * (Math.abs(to - from) / this.travel),
      ),
    );
    const past = (pos - to) * direction;
    this.head = round(pos);
    let hit = pressed === receiver && Math.abs(past) <= 4;
    let perfect = Math.abs(past) <= 1;
    if (this.demo) {
      hit = false;
      if (past >= 0 && !this.autoMiss) {
        this.autoMiss = this.random() < 0.15;
        hit = !this.autoMiss;
        if (hit) perfect = this.random() < 0.1;
      }
    }
    if (hit) {
      if (perfect) this.perfect++;
      else this.good++;
      this.cue(perfect ? "perfect" : "hit");
      this.ball = colors[receiver];
      this.feedback.push({
        side: receiver,
        at: now,
        color: perfect ? white : gold,
      });
      this.speed *= 1.03;
      this.begin(receiver, now, perfect);
    } else if (past > 4) {
      this.cue("miss");
      this.head = from;
      this.since = now;
      this.phase = --this.lives[receiver] ? "point_flash" : "game_over";
      if (this.demo && this.phase === "game_over") this.idle(now);
    }
  }
  private idle(now: number) {
    this.phase = "idle";
    this.demo = false;
    this.hold = null;
    this.since = now;
  }
  // F represents the Pong pad in the arcade menu. During a match, beam
  // edges represent already qualified landings (no GPIO presence sensor).
  tick(now: number, pressed?: number, held = false) {
    if (this.phase === "idle" || this.demo) {
      this.hold = held ? (this.hold ?? now) : null;
      if (this.hold !== null && now - this.hold >= 500) return this.start(now);
    }
    const age = now - this.since;
    switch (this.phase) {
      case "idle":
        if (age >= 600000) this.start(now, true);
        break;
      case "rally":
        this.rally(now, pressed);
        break;
      case "point_flash":
        if (age >= 1500) this.serve(this.target, now);
        break;
      case "game_over":
      case "score":
      case "applause": {
        const count = Math.min(lives, 1 + Math.floor(age / 750));
        while (this.revealed < count) {
          this.revealed++;
          this.cue("chime");
        }
        if (age < lives * 750) this.phase = "score";
        else {
          if (this.phase !== "applause") this.cue("applause");
          this.phase = "applause";
          if (age >= lives * 750 + 3000) this.idle(now);
        }
      }
    }
    this.draw(now);
  }
  private light(i: number, c: RGB, f = 1) {
    if (i < 0 || i >= line.pixels) return;
    for (let k = 0; k < 3; k++) {
      const index = i * 3 + k;
      this.frame[index] = Math.max(this.frame[index], round(c[k] * f));
    }
  }
  private draw(now: number) {
    this.frame.fill(0);
    const age = now - this.since;
    if (this.phase === "idle" || this.phase === "rally") {
      this.feedback = this.feedback.filter((f) => now - f.at < 500);
      const breathe =
        this.phase === "idle"
          ? 0.25 +
            0.75 * (0.5 - 0.5 * Math.cos(2 * Math.PI * ((now % 2600) / 2600)))
          : 1;
      markers.forEach((m, side) => {
        if (this.feedback.some((f) => f.side === side)) return;
        this.light(m, colors[side], 0.6 * breathe);
        this.light(m + (side ? 1 : -1), colors[side], 0.6 * breathe);
      });
      if (this.phase === "idle") return;
      fade.forEach((f, i) =>
        this.light(this.head + i * (this.target ? -1 : 1), this.ball, f),
      );
      const size = round(line.pixels * 0.15);
      for (const { side, at, color } of this.feedback)
        for (let i = 0; i < size; i++)
          this.light(
            side ? line.pixels - 1 - i : i,
            color,
            i ? (1 - (i / (size - 1)) * 0.5) * (1 - (now - at) / 500) : 1,
          );
      return;
    }
    if (this.phase === "score") {
      for (let side = 0; side < 2; side++)
        for (
          let i = 0;
          i < Math.min(this.revealed, lives - this.lives[1 - side]) * step;
          i++
        )
          this.light(side ? line.pixels - 1 - i : i, colors[side]);
    } else if (this.phase === "applause" || this.phase === "point_flash") {
      const full = this.phase === "applause";
      if (Math.floor((age - (full ? lives * 750 : 0)) / 150) % 2 === 0)
        for (let i = 0; i < (full ? line.pixels : half); i++)
          this.light(
            this.target ? i : line.pixels - 1 - i,
            colors[1 - this.target],
          );
    }
  }
}
