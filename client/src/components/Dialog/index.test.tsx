/** What the browser does by itself, the focus, Escape and the page out of reach, is in e2e/pictureViewer.spec.ts. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import Dialog from './index.tsx';

function Page({ onClose }: { onClose: () => void }) {
  const [isOpen, setIsOpen] = useState(true);
  if (!isOpen) return null;
  return (
    <Dialog
      onClose={() => {
        onClose();
        setIsOpen(false);
      }}
      title="A robot"
    >
      <p>It counts screws.</p>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('is open while it is mounted, named by its title, with the focus on the button that closes it', () => {
    render(
      <Dialog onClose={vi.fn()} subtitle="Since 2024" title="A robot">
        <p>It counts screws.</p>
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog', { name: 'A robot' });
    expect(dialog).toHaveProperty('open', true);
    expect(within(dialog).getByRole('heading', { name: 'A robot' })).toBeDefined();
    expect(within(dialog).getByText('Since 2024')).toBeDefined();
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Close' }));
  });

  it('lets the keyboard scroll what it holds, in Safari too', () => {
    render(<Page onClose={vi.fn()} />);

    expect(screen.getByText('It counts screws.').parentElement?.tabIndex).toBe(0);
  });

  it('is in the body, where the browser keeps it modal whatever moves in the page', () => {
    render(<Page onClose={vi.fn()} />);

    expect(screen.getByRole('dialog').parentElement).toBe(document.body);
  });

  it('asks the browser to close it on a press outside', () => {
    render(<Page onClose={vi.fn()} />);

    expect(screen.getByRole('dialog').getAttribute('closedby')).toBe('any');
  });

  it('is closed before it leaves the page, which is when the browser gives the focus back', () => {
    const { unmount } = render(<Page onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog');

    unmount();

    expect(dialog).toHaveProperty('open', false);
  });

  it('tells its parent once that the visitor closed it', async () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open when React mounts it twice, as it does in development', async () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />, { wrapper: StrictMode });

    // the close of the first mount is told after the second one
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveProperty('open', true);
  });
});
