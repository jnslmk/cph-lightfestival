import { type Vector2, Vector3 } from "three";
import { stand, stations } from "./stand";
import { Bed, bedAt, reboundSpeed, rowZ, wells } from "./trampoline";

const gravity = 14;
const groundBuffer = 0.12;
const pumpWindow = 0.28;

// In the proposal the festival pair stands east of the line, clear of the stands.
export const duoShift = 1.8;

export class Walker {
  readonly beds: Bed[];
  private contact?: Bed;
  private landingSpeed = 0;
  private pumped = false;
  private velocity = new Vector3();
  private feet = 0;
  private impact = 0;
  private queued = 0;
  private stride = 0;
  private bob = 0;
  private eye = 1.57;

  constructor(reducedMotion = false) {
    this.beds = wells.map(() => new Bed(reducedMotion));
  }

  reset(eye: number) {
    this.eye = eye;
    this.contact = undefined;
    this.pumped = false;
    for (const bed of this.beds) bed.reset();
    this.feet = this.impact = this.queued = this.bob = this.stride = 0;
    this.velocity.set(0, 0, 0);
  }
  get canPump() {
    if (this.pumped) return false;
    if (this.contact) return this.contact.compressing;
    // Predict surface contact with the same gravity as the flight step.
    const vy = this.velocity.y;
    return (
      vy < 0 && this.feet + pumpWindow * (vy - 0.5 * gravity * pumpWindow) <= 0
    );
  }
  jump() {
    if (this.canPump) this.pumped = true;
    if (!this.contact) this.queued = groundBuffer;
  }
  get moving() {
    return (
      this.beds.some((bed) => bed.moving) ||
      this.queued > 0 ||
      this.feet > 0 ||
      this.velocity.lengthSq() > 0.001 ||
      this.impact > 0.001 ||
      this.bob > 0.001
    );
  }

  private verticalStep(p: Vector3, step: number) {
    const v = this.velocity;
    for (const bed of this.beds) bed.step(step);
    if (this.contact) {
      // Commit to the bed at touchdown. Steering across the rim while it
      // compresses should carry the visitor out on the same rebound.
      if (this.contact.loaded) return;
      this.contact = undefined;
      v.y = reboundSpeed(this.landingSpeed, this.pumped);
      this.pumped = false;
    }
    if (this.feet === 0 && v.y === 0) return;
    this.feet += step * (v.y - 0.5 * gravity * step);
    v.y -= gravity * step;
    if (this.feet > 0) return;

    const index = bedAt(p.x, p.z);
    if (index >= 0) {
      // Recover the speed at the surface so substep overshoot adds no energy.
      this.landingSpeed = Math.sqrt(v.y * v.y + 2 * gravity * this.feet);
      this.contact = this.beds[index];
      this.contact.load(p.x - wells[index], p.z - rowZ, this.landingSpeed);
      this.queued = 0;
    } else {
      if (v.y < -2) this.impact = 0.054;
      this.pumped = false;
    }
    this.feet = v.y = 0;
  }

  move(
    p: Vector3,
    yaw: number,
    keys: Set<string>,
    draft: boolean,
    dt: number,
    stick?: Vector2,
  ) {
    const axis = (a: string, b: string) =>
      Number(keys.has(a)) - Number(keys.has(b));
    const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const goal = new Vector3(axis("KeyD", "KeyA"), 0, axis("KeyS", "KeyW"))
      .normalize()
      .multiplyScalar(sprint ? 5.8 : 3);
    if (stick && goal.lengthSq() === 0) {
      goal.set(stick.x, 0, stick.y).multiplyScalar(5.8);
    }
    goal.applyAxisAngle(new Vector3(0, 1, 0), yaw);
    const v = this.velocity;
    function blocked(x: number, z: number) {
      const pair = draft ? duoShift : 0;
      // Switching modes can put a figure or a stand on top of the visitor. Steps
      // that lead away from its centre are always free.
      const within = (cx: number, cz: number, r: number) =>
        Math.hypot(x - cx, z - cz) <
        Math.min(r, Math.hypot(p.x - cx, p.z - cz));
      // Both models lean in from their feet, which keeps the camera clear at eye
      // height. The elbow and cup project beyond the left shoulder.
      const duoAt = (x: number, z: number) =>
        Math.hypot(x - 3.05 - pair, z - 3.4) < 0.41 ||
        Math.hypot(x - 2.67 - pair, z - 3.7) < 0.24 ||
        Math.hypot(x - 3.72 - pair, z - 2.98) < 0.41;
      return (
        Math.abs(x) > 19 ||
        z < -6.68 ||
        z > 16 ||
        (duoAt(x, z) && !(duoAt(p.x, p.z) && !within(3.36 + pair, 3.3, 9))) ||
        (draft &&
          stations.some(
            (s) =>
              Math.abs(x - s.x) < stand.width / 2 + 0.25 &&
              Math.abs(z - s.z) < stand.depth / 2 + 0.25 &&
              within(s.x, s.z, 1),
          )) ||
        (!draft && within(-2.39, 2.13, 0.46)) ||
        (x > -11.9 && x < -7.3 && z > -0.54 && z < 2.77) ||
        (x > -12 && x < -6.5 && z > 2.67 && z < 6.8) ||
        (Math.abs(x + 13) < 0.4 && z > -4.18 && z < 4.2) ||
        (Math.abs(x) < 5.43 && Math.abs(z) < 1.76) ||
        // The door step, covered crate and beer table from src/props.ts.
        (x > -5.75 && x < 0 && Math.abs(z) < 0.65) ||
        (Math.abs(x + 7.15) < 0.85 && z < 0 && z > -1.75) ||
        (Math.abs(x + 8.3) < 1.35 && Math.abs(z + 2.8) < 1.05) ||
        (x > -0.28 && x < 1.92 && z < 0 && z > -3)
      );
    }
    // Substep even on slow GPUs so a sprint can't skip through the railings.
    for (
      let remaining = Math.min(0.5, dt);
      remaining > 0;
      remaining -= 1 / 120
    ) {
      const step = Math.min(remaining, 1 / 120);
      if (!this.contact && this.feet === 0 && this.queued > 0) {
        this.queued = 0;
        v.y = 4.55;
      }

      const response = 1 - Math.exp(-step * (this.feet > 0 ? 4 : 18));
      v.x += (goal.x - v.x) * response;
      v.z += (goal.z - v.z) * response;
      if (blocked(p.x + v.x * step, p.z)) v.x = 0;
      p.x += v.x * step;
      if (blocked(p.x, p.z + v.z * step)) v.z = 0;
      p.z += v.z * step;
      this.impact *= Math.exp(-step * 14);
      this.verticalStep(p, step);
      this.queued = Math.max(0, this.queued - step);
      const speed = Math.hypot(v.x, v.z);
      this.stride += step * speed * 4;
      this.bob += ((this.feet === 0 ? speed * 0.004 : 0) - this.bob) * response;
    }
    if (!this.moving) this.reset(this.eye);
    p.y =
      this.eye +
      this.feet +
      (this.contact?.offset ?? 0) -
      this.impact +
      this.bob * Math.sin(this.stride);
  }
}
