/**
 * Extraction sound, synthesised with WebAudio (no audio files).
 * Two layers: a low pump hum that follows pressure, and filtered noise that follows flow.
 * Nothing is created until the user turns sound on, which also satisfies autoplay rules.
 */
import type { ShotState } from '../model/extraction';

interface Rig {
  context: AudioContext;
  noise: AudioBuffer;
  hum: GainNode;
  hiss: GainNode;
}

let rig: Rig | null = null;
let enabled = false;

function build(): Rig {
  const context = new AudioContext();

  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 3200;
  band.Q.value = 0.6;
  const hiss = context.createGain();
  hiss.gain.value = 0;
  source.connect(band).connect(hiss).connect(context.destination);
  source.start();

  // Vibratory pumps run at mains frequency.
  const pump = context.createOscillator();
  pump.type = 'triangle';
  pump.frequency.value = 50;
  const soften = context.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 220;
  const hum = context.createGain();
  hum.gain.value = 0;
  pump.connect(soften).connect(hum).connect(context.destination);
  pump.start();

  return { context, noise, hum, hiss };
}

function setLevels(hum: number, hiss: number): void {
  if (!rig) return;
  const now = rig.context.currentTime;
  // setTargetAtTime glides, so levels never click.
  rig.hum.gain.setTargetAtTime(hum, now, 0.12);
  rig.hiss.gain.setTargetAtTime(hiss, now, 0.12);
}

/** Call from a user gesture. */
export function enableSound(on: boolean): void {
  enabled = on;
  if (on) {
    rig ??= build();
    void rig.context.resume();
  } else {
    setLevels(0, 0);
  }
}

/** The shared audio context and noise, or null while sound is off. */
export const audio = () => (enabled ? rig : null);

export function updateSound(shot: ShotState): void {
  if (!enabled) return;
  setLevels((shot.pressure / 12) * 0.11, 0.006 + Math.min(shot.flow, 4) * 0.009);
}

export function stopSound(): void {
  setLevels(0, 0);
}
