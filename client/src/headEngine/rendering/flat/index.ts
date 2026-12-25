/** The head without WebGL2: the same mesh, lit once, with one flat square for each cell. It does not move. */
import type { RgbPalette } from '../../colors';
import type { Renderer } from '../renderer';
import type { FlatFacet } from './flatFacets';

import { mixColors } from '../../colors';
import { rotation } from '../../math';
import { buildMesh } from '../../mesh/buildMesh';
import { HEAD, NECK } from '../../mesh/headMesh';
import { fitCanvas } from '../renderer';
import { visibleFacets } from './flatFacets';

/** Turned enough to show its nose and its cheek: there is no cube to give it depth. */
const POSE = rotation({ pitch: 0.02, roll: 0, yaw: -0.42 });
/** The side of the drawing, in heights of the head: the neck is under the chin. */
const EXTENT = 1.4;
/** The neck comes apart from this far below the middle of the head, over this distance, in heights of the head. */
const NECK_HOLES = { from: 0.47, over: 0.15 };
/** Between two squares, in CSS pixels. */
const GAP = 1;

/** Whether the neck has a hole there. Nothing is random: the drawing must not change when the window does. */
function isHole(column: number, row: number, missingShare: number): boolean {
  const pick = ((column * 73 + row * 151 + ((column * row) % 7) * 37) % 100) / 100;
  return pick < missingShare;
}

/** Paints the head small, one pixel for each cell. Returns the pixels: red, green, blue and alpha. */
function paintCells(
  sketch: CanvasRenderingContext2D,
  facets: readonly FlatFacet[],
  { heightInCells, side }: { heightInCells: number; side: number },
  { head, headShade }: RgbPalette,
): Uint8ClampedArray {
  sketch.canvas.width = side;
  sketch.canvas.height = side;
  for (const { light, outline } of facets) {
    const color = mixColors(headShade, head, light).map((channel) => Math.round(255 * channel));
    sketch.fillStyle = `rgb(${color.join(' ')})`;
    sketch.beginPath();
    for (const [x, y] of outline) sketch.lineTo(side / 2 + (x * heightInCells) / 2, side / 2 - (y * heightInCells) / 2);
    sketch.fill();
  }
  return sketch.getImageData(0, 0, side, side).data;
}

/** Null when the browser cannot draw at all. */
export function createFlatRenderer(canvas: HTMLCanvasElement): null | Renderer {
  const pen = canvas.getContext('2d');
  const sketch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!pen || !sketch) return null;
  const facets = visibleFacets([...buildMesh(HEAD), ...buildMesh(NECK)], POSE);

  return {
    dispose: () => {
      canvas.width = 0; // gives its memory back
    },
    draw: ({ canvas: size, face, placement: { head, heightInCells } }) => {
      fitCanvas(canvas, size);
      pen.setTransform(size.scale, 0, 0, size.scale, 0, 0);
      pen.clearRect(0, 0, size.width, size.height);

      const side = Math.ceil(heightInCells * EXTENT);
      const pixels = paintCells(sketch, facets, { heightInCells, side }, face.palette);
      const cell = head.size / heightInCells;
      for (let index = 0; index < side * side; index++) {
        const [red = 0, green = 0, blue = 0, alpha = 0] = pixels.subarray(index * 4, index * 4 + 4);
        const [column, row] = [index % side, Math.floor(index / side)];
        const missingShare = ((row - side / 2) / heightInCells - NECK_HOLES.from) / NECK_HOLES.over;
        if (alpha < 128 || isHole(column, row, missingShare)) continue;
        pen.fillStyle = `rgb(${red} ${green} ${blue})`;
        pen.fillRect(
          head.center.x + (column - side / 2) * cell,
          head.center.y + (row - side / 2) * cell,
          cell - GAP,
          cell - GAP,
        );
      }
    },
  };
}
