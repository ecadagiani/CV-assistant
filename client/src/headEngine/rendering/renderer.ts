import type { FaceFrame } from '../face';
import type { Placement, Size } from '../placement';

/** All that an image shows. */
export type Scene = {
  /** In CSS pixels. `scale` is the number of pixels drawn for each of them. */
  canvas: { scale: number } & Size;
  /** The time since the previous image, in seconds. */
  dt: number;
  face: FaceFrame;
  placement: Placement;
};

export type Renderer = { dispose: () => void; draw: (scene: Scene) => void };

/** Call it just before drawing: a canvas that changes size is cleared. */
export function fitCanvas(canvas: HTMLCanvasElement, { height, scale, width }: Scene['canvas']): void {
  const pixels = { height: Math.round(height * scale), width: Math.round(width * scale) };
  if (canvas.width !== pixels.width) canvas.width = pixels.width;
  if (canvas.height !== pixels.height) canvas.height = pixels.height;
}
