/** float32Buffer packs the embeddings sent to Redis. */
import { describe, expect, it } from 'vitest';

import { float32Buffer } from './buffer.js';

describe('float32Buffer', () => {
  it('stores the numbers as 32-bit floats, the format of the Redis vector fields', () => {
    const buffer = float32Buffer([1, -0.5, 0.1]);

    expect(buffer).toHaveLength(12);
    expect(Array.from(new Float32Array(buffer.buffer, buffer.byteOffset, 3))).toStrictEqual([
      1,
      -0.5,
      Math.fround(0.1),
    ]);
  });
});
