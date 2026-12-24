import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { HeadEngine, HeadInput } from '../../head/types.ts';

import { HEAD_INPUT } from '../../../test/helpers/headInput.ts';
import { createHead } from '../../head/index.ts';
import HeadCanvas from './index.tsx';

vi.mock('../../head/index.ts', () => ({ createHead: vi.fn<typeof createHead>() }));

const fakeEngine = () => ({ destroy: vi.fn<HeadEngine['destroy']>(), update: vi.fn<HeadEngine['update']>() });
let engines: ReturnType<typeof fakeEngine>[];

beforeEach(() => {
  engines = [];
  vi.mocked(createHead).mockImplementation(() => {
    const engine = fakeEngine();
    engines.push(engine);
    return engine;
  });
});

const READING: HeadInput = { ...HEAD_INPUT, activity: 'reading' };

describe('HeadCanvas', () => {
  it('starts one engine in an empty host, which a screen reader does not see', () => {
    const { container } = render(<HeadCanvas input={HEAD_INPUT} />);

    const host = container.firstElementChild;
    expect(vi.mocked(createHead).mock.calls).toStrictEqual([[host]]);
    expect(host?.childNodes).toHaveLength(0);
    expect(host?.getAttribute('aria-hidden')).toBe('true');
  });

  it('tells the same engine each change of the page', () => {
    const { rerender } = render(<HeadCanvas input={HEAD_INPUT} />);
    rerender(<HeadCanvas input={READING} />);

    expect(engines).toHaveLength(1);
    expect(engines[0]?.update.mock.calls).toStrictEqual([[HEAD_INPUT], [READING]]);
  });

  it('stops the engine when it leaves the page', () => {
    const { unmount } = render(<HeadCanvas input={HEAD_INPUT} />);
    expect(engines[0]?.destroy).not.toHaveBeenCalled();

    unmount();

    expect(engines[0]?.destroy).toHaveBeenCalledOnce();
  });

  it('leaves one engine that knows the page when React mounts it twice', () => {
    render(
      <StrictMode>
        <HeadCanvas input={HEAD_INPUT} />
      </StrictMode>,
    );

    const [first, second, ...others] = engines;
    expect(others).toStrictEqual([]);
    expect(first?.destroy).toHaveBeenCalledOnce();
    expect(second?.destroy).not.toHaveBeenCalled();
    expect(second?.update).toHaveBeenLastCalledWith(HEAD_INPUT);
  });
});
