import { describe, expect, it, vi } from 'vitest';

import { createFlatRenderer } from '.';

describe('createFlatRenderer', () => {
  it('should give nothing when the browser cannot draw', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    expect(createFlatRenderer(document.createElement('canvas'))).toBeNull();
  });
});
