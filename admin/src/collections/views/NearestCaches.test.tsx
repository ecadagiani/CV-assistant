import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { adminFetch } from 'src/services/api';
import Theme from 'src/ui/Theme';

import NearestCaches from './NearestCaches';

vi.mock('src/services/api', { spy: true });

describe('NearestCaches', () => {
  it('should not spend tokens before the visitor asks for them', () => {
    render(
      <Theme>
        <NearestCaches id="64b7f0" />
      </Theme>,
    );

    expect(screen.getByRole('button', { name: 'Load' })).toBeDefined();
    expect(adminFetch).not.toHaveBeenCalled();
  });

  it('should show the closest questions when the visitor loads them', async () => {
    vi.mocked(adminFetch).mockResolvedValue({
      nearest: [{ _id: '64b7f1', distance: 0.0123456, question: 'Which languages are spoken?' }],
      totalTokens: 7,
    });
    render(
      <Theme>
        <NearestCaches id="64b7f0" />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    expect(await screen.findByRole('row', { name: '1 64b7f1 0.01235 Which languages are spoken?' })).toBeDefined();
    expect(screen.getByText('Embedding the question took 7 tokens.')).toBeDefined();
    expect(vi.mocked(adminFetch).mock.lastCall?.[0]).toBe('/semantic-caches/64b7f0/nearest');
  });
});
