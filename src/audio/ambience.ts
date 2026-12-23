/**
 * Three soft layers for relax mode: rain on a window, a quiet café, and slow electric-piano chords.
 * All synthesised, so there is nothing to download and nothing ever loops audibly.
 */
import { audio } from './hiss';

type Layer = 'rain' | 'cafe' | 'music';
const LEVEL: Record<Layer, number> = { rain: 0.5, cafe: 0.5, music: 0.55 };
const layers = new Map<Layer, { gain: GainNode; timer: ReturnType<typeof setTimeout> | undefined; play: () => number }>();
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Looped noise through a filter, into `out`. */
function wash(context: AudioContext, noise: AudioBuffer, out: AudioNode, type: BiquadFilterType, frequency: number, q: number, level: number, rate = 1): GainNode {
  const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true, playbackRate: rate });
  const tone = new BiquadFilterNode(context, { type, frequency, Q: q });
  const gain = new GainNode(context, { gain: level });
  source.connect(tone).connect(gain).connect(out);
  source.start(0, Math.random() * 1.5);
  return gain;
}
/** A slow swell, so a steady sound breathes. */
function sway(context: AudioContext, target: AudioParam, hertz: number, depth: number): void {
  const wave = new OscillatorNode(context, { frequency: hertz });
  wave.connect(new GainNode(context, { gain: depth })).connect(target);
  wave.start();
}
function tone(context: AudioContext, out: AudioNode, frequency: number, level: number, attack: number, length: number, at = context.currentTime): void {
  const wave = new OscillatorNode(context, { frequency });
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  wave.connect(gain).connect(out);
  wave.start(at);
  wave.stop(at + length + 0.05);
}

/** Sets a layer up, and returns what it does from time to time, with the wait until the next one. */
const BUILD: Record<Layer, (context: AudioContext, noise: AudioBuffer, out: GainNode) => () => number> = {
  rain: (context, noise, out) => {
    const body = wash(context, noise, out, 'lowpass', 900, 0.3, 0.12, 0.8);
    wash(context, noise, out, 'highpass', 5200, 0.3, 0.012);
    sway(context, body.gain, 0.07, 0.025);
    // Single drops on the glass.
    return () => {
      const f = between(900, 2400);
      tone(context, out, f, between(0.006, 0.022), 0.002, between(0.03, 0.08));
      return between(60, 420);
    };
  },
  cafe: (context, noise, out) => {
    // Voices with no words: noise at the pitch of speech, swelling at the speed of talk.
    [[260, 0.05, 0.31], [480, 0.04, 0.43], [820, 0.018, 0.23]].forEach(([f, level, speed]) => {
      const voice = wash(context, noise, out, 'bandpass', f!, 2.2, level!, 0.6);
      sway(context, voice.gain, speed!, level! * 0.5);
      sway(context, voice.gain, speed! * 7.3, level! * 0.25);
    });
    // A cup meeting its saucer, somewhere behind you.
    return () => {
      const f = between(2300, 3600);
      tone(context, out, f, 0.012, 0.002, 0.35);
      tone(context, out, f * 1.52, 0.006, 0.002, 0.22);
      return between(3500, 11000);
    };
  },
  music: (context, _noise, out) => {
    const soft = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1300, Q: 0.2 });
    soft.connect(out);
    // Four warm chords that can follow one another in any order.
    const chords = [[174.61, 220, 261.63, 329.63], [146.83, 220, 261.63, 349.23], [130.81, 196, 246.94, 329.63], [164.81, 196, 246.94, 293.66]];
    let now = 0;
    return () => {
      const chord = chords[now]!;
      now = (now + 1 + Math.floor(Math.random() * 3)) % chords.length;
      chord.forEach((f, i) => {
        const at = context.currentTime + i * between(0.05, 0.16);
        tone(context, soft, f, 0.045, 0.03, 6.5, at);
        tone(context, soft, f * 2, 0.01, 0.01, 2.6, at);
      });
      // Now and then a note of melody on top.
      if (Math.random() < 0.7) tone(context, soft, chord[Math.floor(Math.random() * 4)]! * 2, 0.03, 0.02, 4, context.currentTime + between(1.6, 3.4));
      return between(5200, 7200);
    };
  },
};

export function ambience(want: Record<Layer, boolean>): void {
  const a = audio();
  for (const id of Object.keys(want) as Layer[]) {
    let layer = layers.get(id);
    if (want[id] && a) {
      if (!layer) {
        const gain = new GainNode(a.context, { gain: 0 });
        gain.connect(a.context.destination);
        layer = { gain, timer: undefined, play: BUILD[id](a.context, a.noise, gain) };
        layers.set(id, layer);
      }
      layer.gain.gain.setTargetAtTime(LEVEL[id], a.context.currentTime, 0.9);
      if (layer.timer === undefined) {
        const { play } = layer;
        const entry = layer;
        const next = () => (entry.timer = setTimeout(next, play()));
        next();
      }
    } else if (layer) {
      layer.gain.gain.setTargetAtTime(0, layer.gain.context.currentTime, 0.4);
      clearTimeout(layer.timer);
      layer.timer = undefined;
    }
  }
}
