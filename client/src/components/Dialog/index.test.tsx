/** What the browser does by itself, the focus, Escape and the page out of reach, is in e2e/pictureViewer.spec.ts. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import Dialog from './index.tsx';

function Page({ onClose }: { onClose: () => void }) {
  const [isOpen, setIsOpen] = useState(true);
  if (!isOpen) return null;
  return (
    <Dialog
      label="A robot"
      onClose={() => {
        onClose();
        setIsOpen(false);
      }}
    >
      <p>It counts screws.</p>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('is open while it is mounted, named by its title, with the focus on the button that closes it', () => {
    render(
      <Dialog label="A robot" onClose={vi.fn()}>
        <p>It counts screws.</p>
      </Dialog>,
    );

    expect(screen.getByRole('dialog', { name: 'A robot' })).toHaveProperty('open', true);
    expect(screen.getByRole('heading', { name: 'A robot' })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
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
