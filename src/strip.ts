import { rasterize } from "./finish";
import * as T from "three";
import { line } from "./game";

// A small independent luminous plane keeps the beam responsive even when
// software WebGL needs hundreds of milliseconds to redraw the harbour.
export function diffuser(duo: T.Group) {
  const surface = document.createElement("canvas");
  surface.id = "diffuser";
  surface.setAttribute("aria-hidden", "true");
  surface.width = 1680;
  surface.height = 112;
  document.body.append(surface);
  const ctx = surface.getContext("2d")!;
  const { width: w, height: h } = surface;
  const scale = line.span / w;
  const plane = new T.Matrix4().makeScale(scale, -scale, scale);
  plane.setPosition(-line.span / 2, line.height + (h * scale) / 2, 1.278);
  const previous = new Uint8Array(line.pixels * 3);
  let dirty = true;
  // Project the silhouettes onto the LED canvas only when the eye moves.
  // Rotation and game frames can reuse the same mask. The broadside game
  // camera is to the left of both people and has a clear view of the strip.
  const mask = document.createElement("canvas");
  mask.width = w / 2;
  mask.height = h / 2;
  const cut = mask.getContext("2d")!;
  const pixels = cut.createImageData(mask.width, mask.height);
  const covered = new Float32Array(mask.width * mask.height);
  const previousEye = new T.Vector3(Infinity, Infinity, Infinity);
  const point = new T.Vector3();
  let projected = new Float32Array(0);
  let masked = false;
  function occlude(eye: T.Vector3) {
    if (eye.equals(previousEye)) return;
    previousEye.copy(eye);
    const wasMasked = masked;
    masked = false;
    if (eye.x > line.span / 2 && eye.z > 2.5) {
      covered.fill(0);
      for (const mesh of duo.children) {
        if (!(mesh instanceof T.Mesh)) continue;
        const pos = mesh.geometry.attributes.position;
        if (projected.length < pos.count * 3)
          projected = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          const t = (eye.z - 1.278) / Math.max(0.001, eye.z - point.z);
          projected[3 * i] =
            (eye.x + (point.x - eye.x) * t + line.span / 2) / (2 * scale);
          projected[3 * i + 1] =
            (line.height - eye.y - (point.y - eye.y) * t) / (2 * scale) +
            mask.height / 2;
          // Behind-eye vertices must never punch a hole in the beam.
          projected[3 * i + 2] = point.z < eye.z ? 1 : 0;
        }
        rasterize(mesh.geometry, projected, covered, mask.width);
      }
      masked = covered.some((value) => value > 0);
      if (masked) {
        for (let i = 0; i < covered.length; i++)
          pixels.data[i * 4 + 3] = 255 * covered[i];
        cut.putImageData(pixels, 0, 0);
      }
    }
    if (masked || wasMasked) dirty = true;
  }
  function project(camera: T.Camera, enabled: boolean) {
    surface.hidden = !enabled || camera.position.z <= 1.278;
    if (surface.hidden) return;
    occlude(camera.position);
    // CSS and Three use the same homogeneous division, with opposite Y axes.
    const x = innerWidth / 2,
      y = innerHeight / 2;
    const transform = new T.Matrix4().set(
      x,
      0,
      0,
      x,
      0,
      -y,
      0,
      y,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    );
    transform
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
      .multiply(plane);
    surface.style.transform = "matrix3d(" + transform.elements.join(",") + ")";
  }
  function draw(frame: Uint8Array) {
    if (surface.hidden || (!dirty && previous.every((v, i) => v === frame[i])))
      return;
    dirty = false;
    previous.set(frame);
    ctx.clearRect(0, 0, w, h);
    // Flat output through the centre of each group. Blend only the edges.
    const g = ctx.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i < line.pixels; i++) {
      const rgb = frame.subarray(3 * i, 3 * i + 3);
      const color =
        "rgb(" +
        Array.from(rgb, (v) => Math.round(255 * Math.pow(v / 255, 0.65))).join(
          ",",
        ) +
        ")";
      g.addColorStop((i + 0.16) / line.pixels, color);
      g.addColorStop((i + 0.84) / line.pixels, color);
    }
    ctx.fillStyle = g;
    ctx.globalCompositeOperation = "lighter";
    for (const [blur, width, opacity] of [
      [14, 22, 0.58],
      [4, 7, 0.82],
      [0, line.width / scale, 1],
    ]) {
      ctx.filter = blur ? "blur(" + blur + "px)" : "none";
      ctx.globalAlpha = opacity;
      ctx.fillRect(0, (h - width) / 2, w, width);
    }
    if (masked) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(mask, 0, 0, w, h);
    }
  }
  return { project, draw };
}
