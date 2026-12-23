import { Vector2 } from "three";

// Touch motion is independent of the keyboard and the two Pong pads. Capture
// each finger separately so the visitor can turn and jump while walking.
export function controls(
  canvas: HTMLCanvasElement,
  look: (dx: number, dy: number) => void,
  jump: () => void,
) {
  const stick = document.querySelector<HTMLElement>("#move")!;
  const jumpButton = document.querySelector<HTMLButtonElement>("#jump")!;
  const velocity = new Vector2();
  const origin = new Vector2();
  const last = new Vector2();
  let walking: number | undefined;
  let looking: number | undefined;

  canvas.onpointerdown = (e) => {
    if (e.pointerType === "mouse" || looking !== undefined) return;
    canvas.setPointerCapture(e.pointerId);
    looking = e.pointerId;
    last.set(e.clientX, e.clientY);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerType === "mouse") {
      if (document.pointerLockElement || e.buttons)
        look(e.movementX, e.movementY);
    } else if (e.pointerId === looking) {
      look(e.clientX - last.x, e.clientY - last.y);
      last.set(e.clientX, e.clientY);
    }
  };
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === looking) looking = undefined;
  };

  function stop() {
    walking = undefined;
    velocity.set(0, 0);
    stick.style.removeProperty("--x");
    stick.style.removeProperty("--y");
  }
  stick.onpointerdown = (e) => {
    if (walking !== undefined) return;
    stick.setPointerCapture(e.pointerId);
    walking = e.pointerId;
    origin.set(e.clientX, e.clientY);
  };
  stick.onpointermove = (e) => {
    if (walking !== e.pointerId) return;
    const delta = velocity.set(e.clientX, e.clientY).sub(origin);
    const distance = delta.length();
    // A small dead zone absorbs taps. A long drag reaches sprint speed.
    delta.setLength(Math.min(1, Math.max(0, (distance - 4) / 46)));
    stick.style.setProperty("--x", delta.x * 22 + "px");
    stick.style.setProperty("--y", delta.y * 22 + "px");
  };
  stick.onlostpointercapture = (e) => {
    if (walking === e.pointerId) stop();
  };
  jumpButton.onpointerdown = jump;
  jumpButton.onclick = (e) => {
    if (e.detail === 0) jump();
  };
  function reset() {
    looking = undefined;
    stop();
  }
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  return velocity;
}
