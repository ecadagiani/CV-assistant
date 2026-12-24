import { expect, it, vi } from 'vitest';

import { messagesState } from 'src/store/messages';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store';
import { storedText } from '../../../test/helpers/textMessages';
import Announcer from './Announcer';

vi.mock('src/ui/Markdown/PlainMarkdown', () => ({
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
