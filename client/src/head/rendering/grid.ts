/** The cells of the filter. Their states are kept in an atlas: the slices of the grid, side by side on one texture. */
import type { Vector } from '../math.ts';

import { NECK_END } from '../mesh/headMesh.ts';
import { createTexture } from './texture.ts';

/** What the grid covers, in halves of the height of the head: enough for a head that turns, and for its neck. */
const COVERED = { bottom: NECK_END - 0.05, height: 2.64, width: 2.3 };

type GridLayout = {
  /** In texels. */
  atlas: { columns: number; height: number; width: number };
  cellSize: number;
  /** The lowest corner of the grid. */
  origin: Vector;
  /** In cells. */
  size: Vector;
};

/** An odd number, so that one column of cells stands on the nose. */
const oddAbove = (value: number): number => Math.ceil(value) | 1;

/** The grid of a head that is this number of cells high, from the chin to the crown. */
function gridLayout(voxels: number): GridLayout {
  const cellSize = 2 / voxels;
  const width = oddAbove(COVERED.width / cellSize);
  const height = Math.ceil(COVERED.height / cellSize);
  const columns = Math.max(1, Math.round(Math.sqrt(height))); // the atlas is almost a square
  return {
    atlas: { columns, height: Math.ceil(width / columns) * height, width: columns * width },
    cellSize,
    origin: [(-width * cellSize) / 2, COVERED.bottom, (-width * cellSize) / 2],
    size: [width, height, width],
  };
}

type Atlas = { framebuffer: WebGLFramebuffer; texture: WebGLTexture };

export type Grid = {
  dispose: () => void;
  layout: GridLayout;
  /** Draws the next state of the cells, given the previous one, and returns it. */
  update: (draw: (previous: WebGLTexture) => void) => WebGLTexture;
  voxels: number;
};

export function createGrid(gl: WebGL2RenderingContext, voxels: number): Grid {
  const layout = gridLayout(voxels);
  const { height, width } = layout.atlas;

  function createAtlas(): Atlas {
    const texture = createTexture(gl, gl.RGBA8, [width, height]);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { framebuffer, texture };
  }
  // a texture cannot be read while it is drawn: the two take turns
  let previous = createAtlas();
  let next = createAtlas();

  return {
    dispose: () => {
      for (const { framebuffer, texture } of [previous, next]) {
        gl.deleteFramebuffer(framebuffer);
        gl.deleteTexture(texture);
      }
    },
    layout,
    update: (draw) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, next.framebuffer);
      gl.viewport(0, 0, width, height);
      draw(previous.texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const { texture } = next;
      [previous, next] = [next, previous];
      return texture;
    },
    voxels,
  };
}
