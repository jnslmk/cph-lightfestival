// Chooses the resolution of the scene buffer from measured frame times. The
// canvas and the interface keep the full display resolution throughout.
export const steps = [1, 0.85, 0.72, 0.6, 0.5, 0.42];

export class Governor {
  level = 0;
  private times: number[] = [];
  private skip = 0;
  private calm = 0;
  private strain = 0;
  // Climb soon at first. Every step that proves too much doubles the wait.
  private hold = 4000;
  private ceiling = 0;
  constructor(private budget = 1000 / 60) {}
  get scale() {
    return steps[this.level];
  }
  // Pick the opening level from the cost of a full-size frame measured behind
  // the loading note, so a slow device does not stutter through its first steps.
  start(cost: number) {
    const goal = Math.sqrt((this.budget * 0.85) / cost);
    const next = steps.findIndex((s) => s <= Math.max(goal, steps.at(-1)!));
    this.level = Math.max(0, next);
  }
  // One interval between two consecutively rendered frames, in milliseconds.
  // Returns true when the scale changed.
  sample(dt: number) {
    // Resizing, tab switches and shader uploads say nothing about steady load.
    if (dt > 250 || this.skip > 0) {
      this.skip = Math.max(0, this.skip - 1);
      return false;
    }
    this.times.push(dt);
    if (this.times.length < 24) return false;
    const sorted = this.times.sort((a, b) => a - b);
    const typical = sorted[12];
    // A steady median can hide every fourth frame arriving late.
    const uneven = sorted[18] > this.budget * 1.25;
    this.strain = uneven ? this.strain + 1 : 0;
    this.times = [];
    if (typical > this.budget * 1.25 || this.strain >= 3) {
      this.calm = this.strain = 0;
      if (this.level === steps.length - 1) return false;
      // Cost follows the pixel count. Step straight to the level that fits.
      const goal = this.scale * Math.sqrt(Math.min(1, this.budget / typical));
      const next = steps.findIndex((s) => s <= goal);
      const from = this.level;
      this.level = Math.max(from + 1, next < 0 ? steps.length - 1 : next);
      // A recent step up that failed is not repeated soon.
      if (from < this.ceiling) this.hold = Math.min(this.hold * 2, 120000);
      this.ceiling = this.level;
      this.skip = 4;
      return true;
    }
    if (uneven) return false;
    this.calm += typical * 24;
    if (this.level > 0 && this.calm > this.hold) {
      this.calm = 0;
      this.level--;
      this.skip = 4;
      return true;
    }
    return false;
  }
  pause() {
    this.times = [];
    this.skip = 2;
  }
}
