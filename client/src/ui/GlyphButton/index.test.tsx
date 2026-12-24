import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import GlyphButton from '.';

describe('GlyphButton', () => {
  it('should have the name of what it does, not of its sign', () => {
    render(<GlyphButton glyph="close" label="Close" />);

    expect(screen.getByRole('button', { name: 'Close' }).textContent).toBe('×');
  });

  it('should not send the form it is in', () => {
    render(<GlyphButton glyph="menu" label="Menu" />);

    expect(screen.getByRole<HTMLButtonElement>('button').type).toBe('button');
  });

  it('should send the form it is in when its type says so', () => {
    render(<GlyphButton glyph="send" label="Send" type="submit" />);

    expect(screen.getByRole<HTMLButtonElement>('button').type).toBe('submit');
  });
});
