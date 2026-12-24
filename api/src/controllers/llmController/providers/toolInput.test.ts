import { describe, expect, it } from 'vitest';

import { parseToolInput } from './toolInput.ts';

describe('parseToolInput', () => {
  it('should read the JSON that the model wrote', () => {
    expect(parseToolInput('{"query":"hiking"}')).toStrictEqual({ query: 'hiking' });
  });

  it.each(['', ' '])('should read %j as the input of a tool without parameter', (json) => {
    expect(parseToolInput(json)).toStrictEqual({});
  });

  it.each(['{"query":"hik', 'hiking'])('should give undefined when the model wrote %j, which is not JSON', (json) => {
    expect(parseToolInput(json)).toBeUndefined();
  });
});
