import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HistoryUserMessage } from '@cv-assistant/contract/payloads.ts';

import { USER_MESSAGE_TYPE } from '../../constants/index.ts';
import MessageUser from './index.tsx';

const DATE = new Date(2026, 11, 7, 10, 30);

describe('MessageUser', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 10), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the text the visitor sent', () => {
    render(<MessageUser data={{ content: { text: 'Hello there' }, type: USER_MESSAGE_TYPE.DEFAULT }} date={DATE} />);
    expect(screen.getByText('Hello there')).toBeDefined();
  });

  it.each([
    ['as typed', "Is <b>O'Neil</b> & co <img src=x onerror=alert(1)> here?"],
    // the API used to escape the text before it stored it
    [
      'escaped, in a message of an old conversation',
      'Is &lt;b&gt;O&#39;Neil&lt;/b&gt; &amp; co &lt;img src=x onerror=alert(1)&gt; here?',
    ],
  ])('shows the HTML that a visitor typed as text, stored %s', (_label, text) => {
    const { container } = render(
      <MessageUser data={{ content: { text }, type: USER_MESSAGE_TYPE.DEFAULT }} date={DATE} />,
    );
    expect(container.textContent).toBe("Is <b>O'Neil</b> & co <img src=x onerror=alert(1)> here?");
    expect(container.querySelector('b, img')).toBeNull();
  });

  it('makes no link that runs a script', () => {
    const text = '[here](javascript:alert(1)) or <javascript:alert(1)>';
    render(<MessageUser data={{ content: { text }, type: USER_MESSAGE_TYPE.DEFAULT }} date={DATE} />);
    expect(screen.getAllByText(/here|javascript/).map((link) => link.getAttribute('href'))).toStrictEqual(['', '']);
  });

  it('shows an empty bubble for a message stored without its text', () => {
    const { container } = render(<MessageUser data={{ type: USER_MESSAGE_TYPE.DEFAULT }} date={DATE} />);
    expect(container.firstElementChild).not.toBeNull();
    expect(container.textContent).toBe('');
  });

  it('sums up a sent contact form, and its cancellation', () => {
    const contact = { body: 'Are you available?', email: 'sam@example.test', name: 'Sam' };
    render(
      <>
        <MessageUser data={{ content: contact, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND }} date={DATE} />
        <MessageUser data={{ content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL }} date={DATE} />
      </>,
    );

    expect(screen.getByText(/Are you available\?/)).toBeDefined();
    expect(screen.getByText(/sam@example.test/)).toBeDefined();
    expect(screen.getByText('Cancel sending a mail')).toBeDefined();
  });

  it('marks the start of each conversation with its date only when asked to', () => {
    const { container, rerender } = render(<MessageUser data={{ type: USER_MESSAGE_TYPE.INITIATE }} date={DATE} />);
    expect(container.textContent).toBe('');

    rerender(<MessageUser data={{ type: USER_MESSAGE_TYPE.INITIATE }} date={DATE} showConversationStart />);
    expect(container.textContent).toBe('12/7, 10:30 AM');

    rerender(<MessageUser data={{ type: USER_MESSAGE_TYPE.INITIATE }} date={DATE} showConversationStart={false} />);
    expect(container.textContent).toBe('');
  });

  it('gives the year of a conversation of another year', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 5), toFake: ['Date'] });
    const { container } = render(
      <MessageUser data={{ type: USER_MESSAGE_TYPE.INITIATE }} date={DATE} showConversationStart />,
    );
    expect(container.textContent).toBe('12/7/2026, 10:30 AM');
  });

  it('shows nothing for an unknown message type', () => {
    const { container } = render(
      <MessageUser data={{ type: 'UNKNOWN' } as unknown as HistoryUserMessage} date={DATE} />,
    );
    expect(container.textContent).toBe('');
  });
});
