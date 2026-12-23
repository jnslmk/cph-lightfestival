import hit from "../vendor/toxic-game/pong.mp3";
import perfect from "../vendor/toxic-game/perfect_pong.mp3";
import miss from "../vendor/toxic-game/pong miss.mp3";
import applause from "../vendor/toxic-game/applause.mp3";
import type { Cue } from "./game";

// Decode once on the user's gesture. Each overlapping cue gets its own pitch.
export class Sounds {
  private context?: AudioContext;
  private samples = new Map<Cue, Promise<AudioBuffer>>();
  private generation = 0;
  // Opening the audio engine can block for a tenth of a second. Do it while the
  // page loads. It stays silent and suspended until a gesture unlocks it.
  prepare() {
    if (!window.AudioContext || this.context) return;
    this.context = new AudioContext();
    void this.context.suspend();
  }
  unlock() {
    this.prepare();
    const context = this.context;
    if (!context) return;
    void context.resume();
    if (this.samples.size) return;
    for (const [name, url] of Object.entries({
      hit,
      perfect,
      miss,
      applause,
    })) {
      const sample = fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => context.decodeAudioData(b));
      sample.catch(() => this.samples.delete(name as Cue));
      this.samples.set(name as Cue, sample);
    }
  }
  play(cue: Cue, volume: number) {
    const c = this.context,
      generation = this.generation;
    // Fusion emits chime events but pong.sfx.chime is unset in the pinned config.
    this.samples.get(cue)?.then(
      (buffer) => {
        if (!c || generation !== this.generation) return;
        const source = c.createBufferSource(),
          gain = c.createGain();
        source.buffer = buffer;
        source.playbackRate.value = 0.9 + 0.2 * Math.random();
        gain.gain.value = volume;
        source.connect(gain).connect(c.destination);
        source.start();
      },
      () => {},
    );
  }
  pause() {
    this.generation++;
    void this.context?.suspend();
  }
}
