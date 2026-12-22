import { Vector3 } from "three";

export class Walker {
  private velocity = new Vector3();
  private feet = 0;
  private impact = 0;
  private queued = 0;
  private stride = 0;
  private bob = 0;
  private eye = 1.57;

  reset(eye: number) {
    this.eye = eye;
    this.feet = this.impact = this.queued = this.bob = this.stride = 0;
    this.velocity.set(0, 0, 0);
  }
  jump() {
    this.queued = 0.12;
  }
  get moving() {
    return (
      this.queued > 0 ||
      this.feet > 0 ||
      this.velocity.lengthSq() > 0.001 ||
      this.impact > 0.001 ||
      this.bob > 0.001
    );
  }
  move(p: Vector3, yaw: number, keys: Set<string>, draft: boolean, dt: number) {
    const axis = (a: string, b: string) =>
      Number(keys.has(a)) - Number(keys.has(b));
    const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const goal = new Vector3(axis("KeyD", "KeyA"), 0, axis("KeyS", "KeyW"))
      .normalize()
      .multiplyScalar(sprint ? 5.8 : 3)
      .applyAxisAngle(new Vector3(0, 1, 0), yaw);
    const v = this.velocity;
    function blocked(x: number, z: number) {
      return (
        Math.abs(x) > 19 ||
        z < -6.68 ||
        z > 16 ||
        (!draft &&
          Math.hypot(x + 2.39, z - 2.13) <
            Math.min(0.46, Math.hypot(p.x + 2.39, p.z - 2.13))) ||
        (x > -11.9 && x < -7.3 && z > -0.54 && z < 2.77) ||
        (x > -12 && x < -6.5 && z > 2.67 && z < 6.8) ||
        (Math.abs(x + 13) < 0.4 && z > -4.18 && z < 4.2) ||
        (Math.abs(x) < 5.43 && Math.abs(z) < 1.76) ||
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
      if (this.feet === 0 && this.queued > 0) {
        this.queued = 0;
        v.y = 4.55;
      }
      this.queued = Math.max(0, this.queued - step);
      const response = 1 - Math.exp(-step * (this.feet > 0 ? 4 : 18));
      v.x += (goal.x - v.x) * response;
      v.z += (goal.z - v.z) * response;
      if (blocked(p.x + v.x * step, p.z)) v.x = 0;
      p.x += v.x * step;
      if (blocked(p.x, p.z + v.z * step)) v.z = 0;
      p.z += v.z * step;
      this.impact *= Math.exp(-step * 14);
      this.feet += step * (v.y - 7 * step);
      v.y -= 14 * step;
      if (this.feet <= 0) {
        if (v.y < -2) this.impact = 0.054;
        this.feet = v.y = 0;
      }
      const speed = Math.hypot(v.x, v.z);
      this.stride += step * speed * 4;
      this.bob += ((this.feet === 0 ? speed * 0.004 : 0) - this.bob) * response;
    }
    if (!this.moving) this.reset(this.eye);
    p.y = this.eye + this.feet - this.impact + this.bob * Math.sin(this.stride);
  }
}
