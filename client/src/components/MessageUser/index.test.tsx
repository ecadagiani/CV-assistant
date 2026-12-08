import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { showAllConversationsState } from '../../store/chat.ts';
import MessageUser from './index.jsx';

const DATE = new Date(2026, 11, 7, 10, 30);

describe('MessageUser', () => {
  it('shows the text the visitor sent', () => {
    renderWithStore(
      <MessageUser data={{ content: { text: 'Hello there' }, type: USER_MESSAGE_TYPE.DEFAULT }} date={DATE} />,
    );
    expect(screen.getByText('Hello there')).toBeDefined();
  });

  it('sums up a sent contact form, and its cancellation', () => {
    const contact = { body: 'Are you available?', email: 'sam@example.test', name: 'Sam' };
    renderWithStore(
      <>
        <MessageUser data={{ content: contact, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND }} date={DATE} />
        <MessageUser data={{ content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL }} date={DATE} />
      </>,
    );

    expect(screen.getByText(/Are you available\?/)).toBeDefined();
    expect(screen.getByText(/sam@example.test/)).toBeDefined();
    expect(screen.getByText('Cancel sending a mail')).toBeDefined();
  });

  it('marks the start of each conversation only when all conversations are shown', () => {
    const { container } = renderWithStore(<MessageUser data={{ type: USER_MESSAGE_TYPE.INITIATE }} date={DATE} />);
    expect(container.textContent).toBe('');

    setStoreValue(showAllConversationsState, true);
    expect(container.textContent).toBe(
      DATE.toLocaleString('en', { day: 'numeric', hour: 'numeric', minute: 'numeric', month: 'numeric' }),
    );
  });

  it('shows nothing for an unknown message type', () => {
    const { container } = renderWithStore(<MessageUser data={{ type: 'UNKNOWN' }} date={DATE} />);
    expect(container.textContent).toBe('');
  });
});
