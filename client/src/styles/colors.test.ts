import { describe, expect, it } from 'vitest';

import { applyColor, colors } from './colors.ts';

describe('applyColor', () => {
  it('gives the color of the palette that the resources name', () => {
    expect(applyColor('colors.teal')).toBe(colors.teal);
  });

  it('keeps a CSS color as it is', () => {
    expect(applyColor('#ff0000')).toBe('#ff0000');
  });

  it('gives nothing for a missing color or a name outside the palette', () => {
    expect(applyColor(undefined)).toBeUndefined();
    expect(applyColor('colors.unknown')).toBeUndefined();
  });
});
