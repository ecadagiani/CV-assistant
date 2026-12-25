import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MetaContext } from 'src/hooks/useMeta';
import Theme from 'src/ui/Theme';

import { SAMPLE_META } from '../../../test/sampleMeta';
import ChatLink from './ChatLink';

describe('ChatLink', () => {
  it.each([
    ['userId', 'https://chat.example?userId=64b7f0&allConversations=true&incognito=true'],
    ['conversationId', 'https://chat.example?conversationId=64b7f0&allConversations=true&incognito=true'],
  ] as const)('should open the chat of a %s in a new tab', (parameter, href) => {
    render(
      <Theme>
        <MetaContext value={{ ...SAMPLE_META, frontUrl: 'https://chat.example' }}>
          <ChatLink id="64b7f0" parameter={parameter} />
        </MetaContext>
      </Theme>,
    );

    expect(screen.getByRole('link').getAttribute('href')).toBe(href);
    expect(screen.getByRole('link').getAttribute('target')).toBe('_blank');
  });

  it('should show a dash when the document has no id to follow', () => {
    render(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <ChatLink id={undefined} parameter="userId" />
        </MetaContext>
      </Theme>,
    );

    expect(screen.getByText('—')).toBeDefined();
  });
});
