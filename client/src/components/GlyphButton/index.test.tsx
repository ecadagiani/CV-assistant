import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import GlyphButton from './index.tsx';

describe('GlyphButton', () => {
  it('has the name of what it does, not the one of its sign', () => {
    const onClick = vi.fn();
    render(<GlyphButton glyph="close" label="Close" onClick={onClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByText('×').getAttribute('aria-hidden')).toBe('true');
  });
});
