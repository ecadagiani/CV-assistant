import { expect, it, vi } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { storedText } from '../../../test/helpers/textMessages.ts';
import { messagesState } from '../../store/messages.ts';
import Announcer from './index.tsx';

vi.mock('../../components/Markdown/PlainMarkdown.tsx', () => ({
  default: ({ text }: { text: string }) => {
    if (text === 'BROKEN') throw new Error('This text cannot render');
    return text;
  },
}));

it('says the other answers when one fails to render', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error
  const { container } = renderWithStore(<Announcer />);

  setStoreValue(messagesState, [storedText('1', 'BROKEN'), storedText('2', 'The harbor is open.')]);

  expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('The harbor is open.');
});
