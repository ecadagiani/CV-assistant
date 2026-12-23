import type { FaceFrame } from '../face/index.ts';
import type { Placement, Size } from '../placement.ts';

/** All that an image shows. */
export type Scene = {
  /** The size of the canvas in CSS pixels, and the number of pixels drawn for each of them. */
  canvas: { scale: number } & Size;
  /** The time since the previous image, in seconds. */
  dt: number;
  face: FaceFrame;
  placement: Placement;
};

export type Renderer = { dispose: () => void; draw: (scene: Scene) => void };

/** Changing the size of a canvas clears it: it is done with the drawing of an image, never before. */
export function fitCanvas(canvas: HTMLCanvasElement, { height, scale, width }: Scene['canvas']): void {
  const pixels = { height: Math.round(height * scale), width: Math.round(width * scale) };
  if (canvas.width !== pixels.width) canvas.width = pixels.width;
  if (canvas.height !== pixels.height) canvas.height = pixels.height;
}
