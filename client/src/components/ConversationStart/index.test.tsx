import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import ConversationStart from './index.tsx';

it('is a line with the date of the conversation, in the language of the page', () => {
  render(<ConversationStart date={new Date(2026, 11, 7, 10, 30)} />);

  const separator = screen.getByRole('separator', { name: 'December 7, 2026, 10:30 AM' });
  // the exchange around it can be in the other language
  expect(separator.lang).toBe('en');
});
