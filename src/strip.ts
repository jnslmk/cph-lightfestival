import * as T from "three";
import { line } from "./game";

// A small independent luminous plane keeps the beam responsive even when
// software WebGL needs hundreds of milliseconds to redraw the harbour.
export function diffuser() {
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
  function project(camera: T.Camera, enabled: boolean) {
    surface.hidden = !enabled || camera.position.z <= 1.278;
    if (surface.hidden) return;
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
    if (surface.hidden || previous.every((v, i) => v === frame[i])) return;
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
  }
  return { project, draw };
}
