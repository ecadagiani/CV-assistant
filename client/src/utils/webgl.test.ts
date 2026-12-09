import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The module, fresh for each test: it keeps the result of its first probe. */
async function loadCanUseWebGL() {
  return (await import('./webgl.ts')).canUseWebGL;
}

beforeEach(() => {
  vi.resetModules();
});

describe('canUseWebGL', () => {
  it('is true when the browser creates a WebGL 2 context, which it releases at once', async () => {
    const loseContext = vi.fn();
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ getExtension: () => ({ loseContext }) } as unknown as WebGL2RenderingContext);
    const canUseWebGL = await loadCanUseWebGL();

    expect(canUseWebGL()).toBe(true);
    expect(getContext).toHaveBeenCalledWith('webgl2');
    expect(loseContext).toHaveBeenCalledOnce();
  });

  it('is false when the browser gives no WebGL 2 context', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const canUseWebGL = await loadCanUseWebGL();

    expect(canUseWebGL()).toBe(false);
  });

  it('is false when asking for the context throws', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked');
    });
    const canUseWebGL = await loadCanUseWebGL();

    expect(canUseWebGL()).toBe(false);
  });

  it('probes once, and gives the same answer after', async () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const canUseWebGL = await loadCanUseWebGL();

    canUseWebGL();
    canUseWebGL();

    expect(getContext).toHaveBeenCalledOnce();
  });
});
