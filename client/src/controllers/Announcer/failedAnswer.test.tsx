import { expect, it, vi } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../../constants/index.ts';
import { messagesState } from '../../store/messages.ts';
import Announcer from './index.tsx';

vi.mock('../../components/Markdown/PlainMarkdown.tsx', () => ({
  default: ({ text }: { text: string }) => {
    if (text === 'BROKEN') throw new Error('This text cannot render');
    return text;
  },
}));

const textMessage = (id: string, content: string): ChatMessage => ({
  content,
  date: new Date(2026, 11, 7),
  id,
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});

it('says the other answers when one fails to render', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error
  const { container } = renderWithStore(<Announcer />);

  setStoreValue(messagesState, [textMessage('1', 'BROKEN'), textMessage('2', 'The harbor is open.')]);

  expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('The harbor is open.');
});
