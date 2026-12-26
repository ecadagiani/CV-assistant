import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ConversationStart from '.';

describe('ConversationStart', () => {
  it('should show its date and its time when a conversation starts', () => {
    render(<ConversationStart date={new Date(2026, 11, 7, 10, 30)} />);

    expect(screen.getByRole('separator', { name: 'December 7, 2026, 10:30 AM' })).toBeDefined();
  });

  it('should have the language of the page when the exchange around it has another one', () => {
    render(
      <section lang="fr">
        <ConversationStart date={new Date(2026, 11, 7, 10, 30)} />
      </section>,
    );

    expect(screen.getByRole('separator').lang).toBe('en');
  });
});
