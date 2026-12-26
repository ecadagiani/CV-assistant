import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createHead } from 'src/headEngine';

import HeadCanvas from '.';
import { HEAD_INPUT } from '../../../../test/helpers/headInput';

vi.mock('src/headEngine', () => ({ createHead: vi.fn() }));

describe('HeadCanvas', () => {
  it('should tell its engine what the page does when it changes', () => {
    const update = vi.fn();
    vi.mocked(createHead).mockReturnValue({ destroy: vi.fn(), update });
    const { rerender } = render(<HeadCanvas input={HEAD_INPUT} />);

    rerender(<HeadCanvas input={{ ...HEAD_INPUT, activity: 'thinking' }} />);

    expect(update).toHaveBeenLastCalledWith({ ...HEAD_INPUT, activity: 'thinking' });
  });

  it('should destroy its engine when it leaves the page', () => {
    const destroy = vi.fn();
    vi.mocked(createHead).mockReturnValue({ destroy, update: vi.fn() });
    const { unmount } = render(<HeadCanvas input={HEAD_INPUT} />);

    unmount();

    expect(destroy).toHaveBeenCalledOnce();
  });

  it('should give its input to the second engine when React mounts it twice', () => {
    const update = vi.fn();
    vi.mocked(createHead).mockReturnValueOnce({ destroy: vi.fn(), update: vi.fn() });
    vi.mocked(createHead).mockReturnValueOnce({ destroy: vi.fn(), update });

    render(
      <StrictMode>
        <HeadCanvas input={HEAD_INPUT} />
      </StrictMode>,
    );

    expect(update).toHaveBeenLastCalledWith(HEAD_INPUT);
  });
});
