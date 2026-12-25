import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';

vi.mock('./ChatPage', () => ({
  default: () => {
    throw new Error('The page cannot render');
  },
}));

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error
});

describe('App', () => {
  it.each(['The page encountered an error.', 'La page a rencontré une erreur.'])(
    'should say "%s" when the page fails to render',
    (text) => {
      render(<App />);

      expect(screen.getByText(text)).toBeDefined();
    },
  );

  it('should load the page again when the visitor asks for it after the error', () => {
    const reload = vi.fn<Location['reload']>();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ reload } as Partial<Location> as Location);
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Recharger la page · Reload the page' }));

    expect(reload).toHaveBeenCalledOnce();
  });
});
