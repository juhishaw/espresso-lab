/** Where the guest is this frame, so the barista can look at them and the speech bubble can follow. */
export const guest = { x: 0, z: 0, here: false };
/** The speech bubble element. The scene moves it, because React should not render every frame. */
export const bubble: { el: HTMLElement | null; from: 'guest' | 'barista' } = { el: null, from: 'guest' };
