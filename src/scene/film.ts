/** The running order of the opening film: six scenes on one clock, which plays by itself and can be scrubbed. */
export const SCENES = ['bar', 'origin', 'roast', 'brew', 'layers', 'serve'] as const;
/** Seconds each scene lasts. The last one holds. */
const LENGTH = [6.6, 3.2, 3.8, 4.6, 7.4, 4];
export const STARTS = LENGTH.map((_, i) => LENGTH.slice(0, i).reduce((a, b) => a + b, 0));
export const END = LENGTH.reduce((a, b) => a + b, 0);

/** `time` is drawn. `goal` is where the wheel or a dot has asked for. */
export const film = { time: 0, goal: 0 };
export const sceneAt = (time: number) => Math.max(0, STARTS.findLastIndex((s) => time >= s));
/** Going between the café and the close-ups is a cut, hidden by a curtain of coffee. */
export const CUTS = [STARTS[1]!, STARTS[4]!];
export const CURTAIN = 0.5;
