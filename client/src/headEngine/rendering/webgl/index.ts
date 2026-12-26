/** Draws a frame in two passes: `cells` switches the cells of the grid on and off, `view` draws them in the room. */
import type { Renderer } from '../renderer';
import type { Grid } from './grid';
import type { Values } from './pass';

import { rotation } from '../../math';
import { fitCanvas } from '../renderer';
import { bakeHead } from './bake';
import { frameHead } from './camera';
import { createGrid } from './grid';
import { createPass } from './pass';
import { SHADERS } from './shaders';

/** In seconds. The shaders count in 32-bit numbers: after a few hours, the time would lose its decimals. */
const TIME_LOOP = 1000;

/** Null when WebGL2 cannot draw here. The shaders take a moment to be ready: the page keeps working meanwhile. */
export async function createWebglRenderer(canvas: HTMLCanvasElement): Promise<null | Renderer> {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const [cellsPass, viewPass, head] = await Promise.all([
    createPass(gl, SHADERS.cells),
    createPass(gl, SHADERS.view),
    bakeHead(gl),
  ]);
  if (!cellsPass || !viewPass || !head) return null;

  let grid: Grid | null = null;

  return {
    dispose: () => {
      grid?.dispose();
      head.dispose();
      cellsPass.dispose();
      viewPass.dispose();
    },
    draw: ({ canvas: size, dt, face, placement }) => {
      fitCanvas(canvas, size);
      let isFresh = face.isStill;
      if (grid?.heightInCells !== placement.heightInCells) {
        grid?.dispose();
        grid = createGrid(gl, placement.heightInCells);
        isFresh = true;
      }

      const { atlas, cellSize, origin, size: gridSize } = grid.layout;
      const { filter, palette, pose } = face;
      const camera = frameHead(placement.head, size, size.scale);
      const shared: Values = {
        uAtlasColumns: atlas.columns,
        uCameraDistance: camera.distance,
        uCellSize: cellSize,
        uFilter: [filter.center.x, filter.center.y, filter.coarse, filter.medium],
        uGridOrigin: origin,
        uGridSize: gridSize,
        uHeadPosition: [0, pose.lift, 0],
        uHeadRotation: rotation(pose),
        uJaw: face.jaw,
      };

      const cells = grid.update((previous) => {
        cellsPass.draw(
          {
            ...shared,
            uAbsence: face.absence,
            uIsFresh: Number(isFresh),
            uTalking: face.talking,
            uThinking: face.thinking,
            uTime: face.time % TIME_LOOP,
            uTimeStep: dt,
          },
          { uFacetIds: head.facetIds, uFacets: head.facets, uField: head.field, uPreviousCells: previous },
        );
      });

      gl.viewport(0, 0, canvas.width, canvas.height);
      viewPass.draw(
        {
          ...shared,
          uAccentColor: palette.accent,
          uHeadCenter: camera.headCenter,
          uHeadColor: palette.head,
          uHeadShade: palette.headShade,
          uLineColor: palette.line,
          uPixelSize: camera.pixelSize,
          uRoomColor: palette.room,
          uRoomMax: camera.room.max,
          uRoomMin: camera.room.min,
          uRoomShade: palette.roomShade,
          uShadowStrength: camera.shadowStrength * (1 - 0.8 * face.absence),
          uSparkle: face.sparkle,
        },
        { uCells: cells, uField: head.field },
      );
    },
  };
}
