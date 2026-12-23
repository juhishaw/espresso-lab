/** Where the guest is this frame, so the barista can look at them. */
export const guest = { x: 0, z: 0, here: false };
/** The barista's thought bubble. The scene moves it, because React should not render every frame. */
export const bubble: { el: HTMLElement | null } = { el: null };
