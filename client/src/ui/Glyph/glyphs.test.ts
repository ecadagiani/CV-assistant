/** A browser would draw a missing sign with another font. How to add one: assets/fonts/README.md. */
import { describe, expect, it } from 'vitest';

import fonts from '../../styles/fonts.css?raw';
import { GLYPHS } from './glyphs';

describe('GLYPHS', () => {
  it('should only hold signs that the font has', () => {
    const signs = Object.values(GLYPHS).join('');

    expect(signs).toMatch(/^[\u0020-\u00FF\u2190\u2192\u2193\u2197\u21B5\u21BB\u2212\u2261\u22EE]+$/);
  });

  it('should be declared in both weights of the font', () => {
    const declarations = fonts.match(/U\+2190, U\+2192-2193, U\+2197, U\+21B5, U\+21BB, U\+2261, U\+22EE;/g);

    expect(declarations).toHaveLength(2);
  });
});
