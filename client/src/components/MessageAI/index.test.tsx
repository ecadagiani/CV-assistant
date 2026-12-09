import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { IntentLinkContext } from '../TextChat/intentLinkContext.ts';
import MessageAI from './index.tsx';

describe('MessageAI', () => {
  it('renders its intent links as plain text, even inside a context that handles them', () => {
    render(
      <IntentLinkContext value={vi.fn()}>
        <MessageAI
          date={new Date(2026, 11, 7, 10, 30)}
          isVerified={false}
          text='See :intent-link[the skills]{input="Show skills" payload=skills}'
        />
      </IntentLinkContext>,
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('See the skills').tagName).toBe('P');
  });
});
