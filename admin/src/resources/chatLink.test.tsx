import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MetaContext } from 'src/hooks/useMeta';

import { DEFAULT_SORTS } from '../../test/defaultSorts.ts';
import { renderWithTheme } from '../../test/renderWithTheme.tsx';
import ChatLink from './chatLink.tsx';

const ID = '64b7f0c2a1b2c3d4e5f60718';
const META = {
  defaultSorts: DEFAULT_SORTS,
  filters: {
    bans: {},
    conversations: {},
    knowledges: {},
    'llm-limiters': {},
    messages: {},
    'semantic-caches': {},
    settings: {},
    users: {},
  },
  frontUrl: 'https://chat.example',
};

describe('ChatLink', () => {
  it.each([
    ['userId', `https://chat.example?userId="${ID}"&allConversations=true&incognito=true`],
    ['conversationId', `https://chat.example?conversationId="${ID}"&allConversations=true&incognito=true`],
  ] as const)('opens the chat by %s in a new tab', (queryKey, href) => {
    renderWithTheme(
      <MetaContext value={META}>
        <ChatLink id={ID} queryKey={queryKey} />
      </MetaContext>,
    );

    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe(href);
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('shows a dash without an id', () => {
    renderWithTheme(
      <MetaContext value={META}>
        <ChatLink id={undefined} queryKey="userId" />
      </MetaContext>,
    );

    expect(screen.getByText('—')).toBeDefined();
  });
});
