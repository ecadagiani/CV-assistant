import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Button from './index.tsx';

describe('Button', () => {
  it('is named by its text, without the sign beside it', () => {
    render(<Button glyph="external">Open</Button>);

    expect(screen.getByRole('button', { name: 'Open' }).textContent).toBe('Open↗');
  });

  it('sends the form it is in only when it is asked to', () => {
    const onSubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
    });
    render(
      <form>
        <Button>Cancel</Button>
        <Button type="submit">Send</Button>
      </form>,
    );
    screen.getByRole('button', { name: 'Send' }).closest('form')?.addEventListener('submit', onSubmit);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
