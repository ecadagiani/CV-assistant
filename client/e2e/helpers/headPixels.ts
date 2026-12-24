/** The image of the head, as the visitor sees it in the page: its light, and the place that its cells cover. */
import type { Page } from '@playwright/test';

import { readPixels } from './pixels.ts';

/** A square of the image, in the pixels of the page. */
type Block = {
  /** Whether it has the hard edges of the cells: the room behind the head is smooth. */
  isCells: boolean;
  /** Its mean luminance, from 0 to 255. */
  light: number;
  x: number;
  y: number;
};
const BLOCK_SIZE = 10;

/** Two pixels side by side that differ more than this, in luminance, are on the two sides of an edge. */
const EDGE = 12;

/** Cuts the image of the head in blocks, without the page over it. */
export async function readImage(page: Page): Promise<Block[]> {
  const { colorAt, height, width } = await readPixels(page, {
    style: '#chat-container > :not([data-activity]) { visibility: hidden !important }',
  });
  const lightAt = (x: number, y: number) => {
    const [red, green, blue] = colorAt(x, y);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };

  const readBlock = (x: number, y: number): Block => {
    let edges = 0;
    let light = 0;
    for (let row = y; row < y + BLOCK_SIZE; row++)
      for (let column = x; column < x + BLOCK_SIZE; column++) {
        light += lightAt(column, row) / BLOCK_SIZE ** 2;
        if (Math.abs(lightAt(column, row) - lightAt(column + 1, row)) > EDGE) edges += 1;
      }
    return { isCells: edges >= BLOCK_SIZE, light, x, y };
  };

  const blocks = [];
  for (let y = 0; y + BLOCK_SIZE < height; y += BLOCK_SIZE)
    for (let x = 0; x + BLOCK_SIZE < width; x += BLOCK_SIZE) blocks.push(readBlock(x, y));
  return blocks;
}

export const meanLight = (blocks: Block[]) => blocks.reduce((sum, { light }) => sum + light, 0) / blocks.length;

/** How much the light changes from one image to another of the same size, in the block where it changes most. */
export const largestChange = (before: Block[], after: Block[]) =>
  Math.max(...before.map(({ light }, index) => Math.abs(light - (after[index]?.light ?? NaN))));

type Box = { bottom: number; left: number; right: number; top: number };

/** The part of the page that these blocks cover. */
export const boundsOf = (blocks: Block[]): Box => ({
  bottom: Math.max(...blocks.map(({ y }) => y)) + BLOCK_SIZE,
  left: Math.min(...blocks.map(({ x }) => x)),
  right: Math.max(...blocks.map(({ x }) => x)) + BLOCK_SIZE,
  top: Math.min(...blocks.map(({ y }) => y)),
});
