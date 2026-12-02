// Synthesised sound, no audio files: a WebAudio engine hum that rises with speed
// and a filtered-noise skid when the car drifts. Everything is guarded — a browser
// without audio, or a screenshot run with no gesture, simply stays silent.
// The noise is built from a seeded generator, never Math.random: the submitted
// program contains no wall-clock or unseeded random anywhere.
import { createRandom } from './random.js';
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let skid = null;
  let skidGain = null;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engine.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();

      const length = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      const noise = createRandom(20261203);
      for (let i = 0; i < length; i += 1) data[i] = noise() * 2 - 1;
      skid = ctx.createBufferSource();
      skid.buffer = buffer;
      skid.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skid.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skid.start();
    } catch {
      ctx = null;
    }
  }

  /** Call every frame with the player's speed (0..1 of top speed) and drift state. */
  function update(speedRatio, drifting, racing) {
    if (!ctx || !engine || !engineGain || !skidGain) return;
    try {
      const now = ctx.currentTime;
      const target = racing ? 0.045 + speedRatio * 0.05 : 0;
      engine.frequency.setTargetAtTime(58 + speedRatio * 165, now, 0.08);
      engineGain.gain.setTargetAtTime(target, now, 0.1);
      skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, now, 0.06);
    } catch {
      // Audio is decoration; a hiccup here must never stop the race.
    }
  }

  function beep(freq, when) {
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.09, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + 0.2);
    } catch {
      // Silent is fine.
    }
  }

  return { start, update, beep };
}
