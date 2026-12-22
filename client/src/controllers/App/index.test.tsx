import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { reportCaughtError } from '../../services/reportCaughtError.ts';
import App from './index.tsx';

// the background is the first controller of the page: its error stands for any error outside the messages
vi.mock('../Background/index.tsx', () => ({
  default: () => {
    throw new Error('The page cannot render');
  },
}));

it('shows an error in both languages when the page fails to render, with a button that reloads it', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  render(<App />, { onCaughtError: reportCaughtError });

  expect(screen.getByRole('alert').textContent).toContain('The page encountered an error.');
  expect(screen.getByRole('alert').textContent).toContain('La page a rencontré une erreur.');
  expect(consoleError).toHaveBeenCalledTimes(1);

  const reload = vi.fn<Location['reload']>();
  vi.spyOn(window, 'location', 'get').mockReturnValue({ reload } as Partial<Location> as Location);
  fireEvent.click(screen.getByRole('button', { name: 'Reload the page / Recharger la page' }));
  expect(reload).toHaveBeenCalledTimes(1);
});
