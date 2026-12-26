import { describe, expect, it, vi } from 'vitest';

import { createPass } from './pass';

describe('createPass', () => {
  it.each([
    { complaints: 1, isLinked: false, reason: 'the driver refuses a shader' },
    { complaints: 0, isLinked: null, reason: 'the context is lost' },
  ])('should complain $complaints times when $reason', async ({ complaints, isLinked }) => {
    const onError = vi.spyOn(console, 'error').mockReturnValue();
    const gl = {
      attachShader: vi.fn(),
      compileShader: vi.fn(),
      createProgram: vi.fn(),
      createShader: vi.fn(),
      deleteProgram: vi.fn(),
      getExtension: vi.fn(),
      getProgramInfoLog: vi.fn(),
      getProgramParameter: () => isLinked,
      linkProgram: vi.fn(),
      shaderSource: vi.fn(),
    };

    await createPass(gl as unknown as WebGL2RenderingContext, '');

    expect(onError).toHaveBeenCalledTimes(complaints);
  });
});
