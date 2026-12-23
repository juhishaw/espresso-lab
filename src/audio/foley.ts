/**
 * Close-up sounds for the brew bar: crunching beans, pouring water, drips and glass.
 * All of it is shaped noise and short sine tones, so there are no recordings to download.
 */
import type { Act } from '../model/brew';
import { audio } from './hiss';

let bed: { gain: GainNode; tone: BiquadFilterNode; context: AudioContext } | null = null;
let clock = 0;

const pick = (a: number, b: number) => a + Math.random() * (b - a);
/** How many of something to start this frame, for an average of `rate` a second. */
const count = (rate: number, dt: number) => Math.floor(rate * dt + Math.random());

/** A soft continuous layer under everything: rumble, water or steam. */
function setBed(level: number, frequency: number): void {
  const a = audio();
  if (!a) return;
  if (!bed) {
    const source = a.context.createBufferSource();
    source.buffer = a.noise;
    source.loop = true;
    const tone = a.context.createBiquadFilter();
    tone.type = 'bandpass';
    tone.Q.value = 0.7;
    const gain = a.context.createGain();
    gain.gain.value = 0;
    source.connect(tone).connect(gain).connect(a.context.destination);
    source.start();
    bed = { gain, tone, context: a.context };
  }
  const now = a.context.currentTime;
  bed.gain.gain.setTargetAtTime(level, now, 0.09);
  bed.tone.frequency.setTargetAtTime(frequency, now, 0.09);
}

/** One bean cracking: a few milliseconds of noise, somewhere between your ears. */
function crack(loud: number, low: number, high: number): void {
  const a = audio();
  if (!a) return;
  const { context, noise } = a;
  const at = context.currentTime + Math.random() * 0.03;
  const length = pick(0.006, 0.032);
  const source = context.createBufferSource();
  source.buffer = noise;
  const tone = context.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = low * (high / low) ** Math.random();
  tone.Q.value = pick(1, 5);
  const gain = context.createGain();
  gain.gain.setValueAtTime(loud * pick(0.25, 1), at);
  gain.gain.exponentialRampToValueAtTime(0.0005, at + length);
  const side = context.createStereoPanner();
  side.pan.value = pick(-0.7, 0.7);
  source.connect(tone).connect(gain).connect(side).connect(context.destination);
  source.start(at, Math.random() * 1.8, length + 0.01);
}

/** A bubble or drip is a tiny tone sliding up; glass and steel are held tones that fade. */
function note(from: number, to: number, loud: number, length: number): void {
  const a = audio();
  if (!a) return;
  const at = a.context.currentTime + Math.random() * 0.02;
  const wave = a.context.createOscillator();
  wave.frequency.setValueAtTime(from, at);
  wave.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = a.context.createGain();
  gain.gain.setValueAtTime(0.0005, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0005, at + length);
  wave.connect(gain).connect(a.context.destination);
  wave.start(at);
  wave.stop(at + length + 0.02);
}
const times = (n: number, run: () => void) => { for (let i = 0; i < n; i++) run(); };
const bubble = (low: number, high: number, loud: number) => { const f = pick(low, high); note(f, f * 1.7, loud, pick(0.03, 0.07)); };

/** Called every frame while a step plays. */
export function foley(act: Act, on: boolean, dt: number): void {
  if (!audio()) return;
  clock += dt;
  if (!on) return setBed(0, 600);
  switch (act) {
    case 'grind': {
      // The crank bites harder on one side of each turn.
      const bite = 0.55 + 0.45 * Math.sin(clock * 5);
      setBed(0.16 + 0.16 * bite, 300 + 120 * bite);
      times(count(35 + 85 * bite, dt), () => crack(0.55 * (0.5 + bite), 700, 5200));
      return times(count(5 * bite, dt), () => crack(0.9, 260, 900));
    }
    case 'add':
      setBed(0.04, 2600);
      return times(count(110, dt), () => crack(0.2, 2200, 7000));
    case 'heat':
      setBed(0.1, 260);
      return times(count(11, dt), () => bubble(170, 420, 0.13));
    case 'wait':
      setBed(0, 600);
      return times(count(1.6, dt), () => bubble(700, 1300, 0.12));
    case 'stir':
      setBed(0.07, 700);
      return times(count(3, dt), () => note(pick(2300, 2900), 2200, 0.05, 0.12));
    case 'press':
    case 'disc':
    case 'assemble':
      return setBed(0.07, 480);
    default:
      setBed(0.15, 1050 + 220 * Math.sin(clock * 3.1));
      times(count(16, dt), () => bubble(380, 1100, 0.06));
  }
}

/** The step is done: a light tap on glass. */
export function chime(): void {
  note(1960, 1950, 0.08, 0.5);
  note(3140, 3120, 0.035, 0.35);
}

export function quiet(): void {
  if (bed) bed.gain.gain.setTargetAtTime(0, bed.context.currentTime, 0.06);
}
