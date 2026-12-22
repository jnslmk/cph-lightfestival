// Inner edges of the fixed rims, in metres on the promenade.
export const wells = [-1.6, 1.45, 4.5, 7.55];
export const rowZ = 5.63;
export const halfWidth = 0.79;
export const halfLength = 1.05;

// A foot can catch the fabric even when the camera is just over the rim.
const footprintRadius = 0.26;
export function bedAt(x: number, z: number) {
  const dz = Math.max(0, Math.abs(z - rowZ) - halfLength);
  if (dz > footprintRadius) return -1;
  return wells.findIndex((center) => {
    const dx = Math.max(0, Math.abs(x - center) - halfWidth);
    return Math.hypot(dx, dz) <= footprintRadius;
  });
}

const contactTime = 0.175;
const firstBoost = 6.8;

export function reboundSpeed(incoming: number, timed: boolean) {
  if (timed) return Math.min(10.5, Math.max(firstBoost, incoming + 1.6));
  const passive = incoming * 0.65;
  return passive < 2 ? 0 : passive;
}

export class Bed {
  x = 0;
  z = 0;
  offset = 0;
  private depth = 0;
  private elapsed = 0;

  constructor(private readonly reducedMotion: boolean) {}

  get moving() {
    return this.depth > 0;
  }

  reset() {
    this.depth = this.offset = 0;
  }

  load(x: number, z: number, speed: number) {
    // A footprint spans several vertices even when it grazes the rim.
    this.x = Math.max(-0.88, Math.min(0.88, x / halfWidth));
    this.z = Math.max(-0.88, Math.min(0.88, z / halfLength));
    this.depth = Math.min(0.38, 0.11 + 0.03 * speed);
    if (this.reducedMotion) this.depth *= 0.3;
    this.elapsed = 0;
  }

  get compressing() {
    return this.moving && this.elapsed < contactTime / 2;
  }

  // The loaded bed returns to neutral in one half-cycle. Once the feet
  // separate, the much lighter fabric rings at a higher frequency.
  get loaded() {
    return this.moving && this.elapsed < contactTime;
  }

  step(dt: number) {
    if (!this.moving) return;
    this.elapsed += dt;
    const free = this.elapsed - contactTime;
    if (free < 0) {
      this.offset =
        -this.depth * Math.sin((Math.PI * this.elapsed) / contactTime);
      return;
    }
    this.offset = this.depth * 0.4 * Math.exp(-9 * free) * Math.sin(38 * free);
    if (free > 0.55) this.reset();
  }
}
