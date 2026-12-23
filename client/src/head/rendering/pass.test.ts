import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeGl } from '../../../test/helpers/fakeGl.ts';
import { createPass } from './pass.ts';

const [ACTIVE_UNIFORMS, COMPLETION_STATUS_KHR, FLOAT, LINK_STATUS, SAMPLER_2D] = [1, 2, 3, 4, 5];
const UNIFORMS = [
  { name: 'uTime', size: 1, type: FLOAT },
  { name: 'uCells', size: 1, type: SAMPLER_2D },
];

/** A context whose program answers this to each question. */
const contextWith = (answers: Record<number, unknown>) =>
  fakeGl({
    ACTIVE_UNIFORMS,
    FLOAT,
    getActiveUniform: (_: unknown, i: number) => UNIFORMS[i] ?? null,
    getExtension: () => ({ COMPLETION_STATUS_KHR }),
    getProgramParameter: (_: unknown, question: number) => answers[question],
    LINK_STATUS,
    SAMPLER_2D,
  });

beforeEach(() => {
  vi.spyOn(console, 'error').mockReturnValue();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a pass that is being built', () => {
  it('waits for a program that compiles beside the page', async () => {
    vi.useFakeTimers();
    const answers: Record<number, unknown> = { [ACTIVE_UNIFORMS]: 0, [COMPLETION_STATUS_KHR]: false };
    const onBuilt = vi.fn();
    void createPass(contextWith(answers), '').then(onBuilt);
    await vi.advanceTimersByTimeAsync(500);

    expect(onBuilt).not.toHaveBeenCalled();

    Object.assign(answers, { [COMPLETION_STATUS_KHR]: true, [LINK_STATUS]: true });
    await vi.advanceTimersByTimeAsync(20);

    expect(onBuilt).toHaveBeenCalledWith(expect.objectContaining({ draw: expect.any(Function) as unknown }));
  });

  it('says why the driver refuses a shader', async () => {
    const pass = await createPass(contextWith({ [COMPLETION_STATUS_KHR]: true, [LINK_STATUS]: false }), '');

    expect(pass).toBeNull();
    expect(console.error).toHaveBeenCalledOnce();
  });

  it('ends without a complaint when the context is lost: a program of before answers null', async () => {
    const pass = await createPass(contextWith({ [COMPLETION_STATUS_KHR]: null, [LINK_STATUS]: null }), '');

    expect(pass).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe('a pass that draws', () => {
  it.each([
    { missing: 'uTime', textures: { uCells: {} }, values: {} },
    { missing: 'uCells', textures: {}, values: { uTime: 1 } },
  ])('refuses to go without $missing', async ({ missing, textures, values }) => {
    const pass = await createPass(contextWith({ [ACTIVE_UNIFORMS]: UNIFORMS.length, [LINK_STATUS]: true }), '');

    expect(() => pass?.draw({ uCells: 0, uTime: 0 }, { uCells: {} })).not.toThrow();
    expect(() => pass?.draw(values, textures)).toThrow(missing);
  });
});
