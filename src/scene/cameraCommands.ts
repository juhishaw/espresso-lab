/**
 * Lets the on-screen camera buttons (plain HTML) talk to the camera (inside the canvas).
 * The buttons are the keyboard and single-tap alternative to dragging: WCAG 2.5.7.
 */
export type CameraCommand = 'left' | 'right' | 'in' | 'out';

const listeners = new Set<(command: CameraCommand) => void>();

export const sendCamera = (command: CameraCommand) => listeners.forEach((l) => l(command));

export function onCamera(listener: (command: CameraCommand) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
