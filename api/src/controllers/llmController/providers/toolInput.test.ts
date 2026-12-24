import { describe, expect, it } from 'vitest';

import { parseToolInput } from './toolInput.ts';

describe('parseToolInput', () => {
  it('parses the JSON of the model', () => {
    expect(parseToolInput('{"query":"hiking"}')).toStrictEqual({ query: 'hiking' });
  });

  it.each(['', ' '])('reads %j as an empty input', (json) => {
    expect(parseToolInput(json)).toStrictEqual({});
  });

  it.each(['{"query":"hik', 'hiking'])('gives undefined for %j, which is not JSON', (json) => {
    expect(parseToolInput(json)).toBeUndefined();
  });
});
