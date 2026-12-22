export const line = { pixels: 70, span: 5, height: 1.65 };
export class Pong {
  time = 60;
  points = [0, 0];
  target = 1;
  position = 0;
  speed = 1;
  boost = 1;
  delay = 0.7;
  playing = false;
  marker(i: number) {
    const inset = Math.round(line.pixels * 0.1);
    return i ? line.pixels - 1 - inset : inset;
  }
  start() {
    Object.assign(this, new Pong());
    this.position = this.marker(0);
    this.playing = true;
  }
  press(i: number) {
    if (!this.playing || this.delay > 0 || this.target !== i) return;
    const d = Math.abs(this.position - this.marker(i));
    if (d > 4) return;
    this.speed *= 1.03;
    this.boost = d <= 1 ? 1.3 : 1;
    this.position = this.marker(i);
    this.target = 1 - i;
  }
  tick(dt: number) {
    if (!this.playing) return;
    dt = Math.min(this.time, dt);
    this.time -= dt;
    if (!this.time) this.playing = false;
    const travel = Math.max(0, dt - this.delay);
    this.delay = Math.max(0, this.delay - dt);
    this.position +=
      (travel *
        (this.marker(this.target) - this.marker(1 - this.target)) *
        this.speed *
        this.boost) /
      2;
    if (this.position <= 0 || this.position >= line.pixels - 1) {
      this.points[1 - this.target]++;
      this.position = this.marker(this.target);
      this.target = 1 - this.target;
      this.delay = 0.7;
      this.speed = this.boost = 1;
    }
  }
}
