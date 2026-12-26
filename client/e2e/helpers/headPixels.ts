/** The drawn head, read from a screenshot: which part of the page it covers, and how its light falls. */
import type { Page } from '@playwright/test';

import { readPixels } from './pixels.ts';

/** A square of the image, whose place is in the pixels of the page. */
type Block = {
  /** The cells of the head have hard edges, and the room behind it is smooth. */
  hasEdges: boolean;
  /** Its mean luminance, from 0 to 255. */
  light: number;
  x: number;
  y: number;
};
const BLOCK_SIZE = 10;

/** Between two pixels side by side, a larger difference of luminance is an edge. */
const EDGE = 12;

/** Cuts the image of the head and of its room into blocks, without the page in front of it. */
export async function readImage(page: Page): Promise<Block[]> {
  const { colorAt, height, width } = await readPixels(page, {
    style: '#chat-container > :not([data-activity]) { visibility: hidden !important }',
  });
  const lightAt = (x: number, y: number) => {
    const [red, green, blue] = colorAt(x, y);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };

  const readBlock = (x: number, y: number): Block => {
    let edgeCount = 0;
    let light = 0;
    for (let row = y; row < y + BLOCK_SIZE; row++)
      for (let column = x; column < x + BLOCK_SIZE; column++) {
        light += lightAt(column, row) / BLOCK_SIZE ** 2;
        if (Math.abs(lightAt(column, row) - lightAt(column + 1, row)) > EDGE) edgeCount += 1;
      }
    return { hasEdges: edgeCount >= BLOCK_SIZE, light, x, y };
  };

  const blocks = [];
  for (let y = 0; y + BLOCK_SIZE < height; y += BLOCK_SIZE)
    for (let x = 0; x + BLOCK_SIZE < width; x += BLOCK_SIZE) blocks.push(readBlock(x, y));
  return blocks;
}

export const headOf = (image: Block[]) => image.filter(({ hasEdges }) => hasEdges);
export const roomOf = (image: Block[]) => image.filter(({ hasEdges }) => !hasEdges);

export const meanLight = (blocks: Block[]) => blocks.reduce((sum, { light }) => sum + light, 0) / blocks.length;

/** The change of light between two images of the same size, in the block where it is the largest. */
export const largestChange = (before: Block[], after: Block[]) =>
  Math.max(...before.map(({ light }, index) => Math.abs(light - (after[index]?.light ?? NaN))));

type Bounds = { bottom: number; left: number; right: number; top: number };

/** The part of the page that these blocks cover. */
export const boundsOf = (blocks: Block[]): Bounds => ({
  bottom: Math.max(...blocks.map(({ y }) => y)) + BLOCK_SIZE,
  left: Math.min(...blocks.map(({ x }) => x)),
  right: Math.max(...blocks.map(({ x }) => x)) + BLOCK_SIZE,
  top: Math.min(...blocks.map(({ y }) => y)),
});
