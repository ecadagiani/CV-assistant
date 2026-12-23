import { describe, expect, it, vi } from 'vitest';

import { createFlatRenderer } from './flatRenderer.ts';

describe('the flat head', () => {
  it('does without when the browser cannot draw', () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValueOnce(null).mockReturnValueOnce(null);

    expect(createFlatRenderer(canvas)).toBeNull();
  });
});
