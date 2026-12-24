import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import LanguageSwitch from '.';

it('should check English when the page speaks it', () => {
  render(<LanguageSwitch />);

  expect(screen.getByRole('radio', { checked: true, name: 'English' })).toBeDefined();
});

it('should put the page in French when the visitor chooses it', async () => {
  render(<LanguageSwitch />);

  fireEvent.click(screen.getByRole('radio', { name: 'Français' }));

  expect(await screen.findByRole('radiogroup', { name: 'Langue' })).toBeDefined();
});
