/** The intent links of a text, and the other directives that the AI could write. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Markdown from '.';
import { IntentLinkContext } from './intentLinkContext';

describe('IntentLink', () => {
  it('should send its input when it is pressed', () => {
    const onIntentLink = vi.fn();
    render(
      <IntentLinkContext value={onIntentLink}>
        <Markdown text='See :intent-link[the skills]{input="Show skills" payload=skills}' />
      </IntentLinkContext>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the skills' }));

    expect(onIntentLink).toHaveBeenCalledExactlyOnceWith({ autoSend: true, input: 'Show skills', payload: 'skills' });
  });

  it('should leave the sending to the visitor when autoSend is false', () => {
    const onIntentLink = vi.fn();
    render(
      <IntentLinkContext value={onIntentLink}>
        <Markdown text='See :intent-link[the skills]{input="Show skills" autoSend=false}' />
      </IntentLinkContext>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the skills' }));

    expect(onIntentLink).toHaveBeenCalledExactlyOnceWith({ autoSend: false, input: 'Show skills', payload: undefined });
  });

  it('should be plain text when the intent links are turned off', () => {
    render(
      <IntentLinkContext value={null}>
        <Markdown text='See :intent-link[the skills]{input="Show skills"}' />
      </IntentLinkContext>,
    );

    expect(screen.getByText('See the skills').tagName).toBe('P');
  });

  it('should say what is missing when nothing gives it a handler', () => {
    vi.spyOn(console, 'error').mockReturnValue(); // React reports the error too

    expect(() => render(<Markdown text=':intent-link[the skills]{input="Show skills"}' />)).toThrow(
      'useIntentLinkHandler must be used within IntentLinkContext',
    );
  });

  it('should ignore an attribute that it does not read, since some names break react-markdown', () => {
    render(
      <IntentLinkContext value={vi.fn()}>
        <Markdown text='See :intent-link[the skills]{input="Show skills" constructor=z}' />
      </IntentLinkContext>,
    );

    expect(screen.getByRole('button', { name: 'the skills' })).toBeDefined();
  });

  describe('any other directive', () => {
    it.each([
      '::iframe{srcdoc="<script>alert(1)</script>"}',
      ':script[alert(1)]',
      'See :img{src=x onerror="alert(1)"} here',
      ':::div\n:iframe[inside]{src=x}\n:::',
      'Two roles:lead and mentor, since 10:30.',
    ])('should stay as it is written: %j', (text) => {
      const { container } = render(<Markdown text={text} />);

      expect(container.textContent).toBe(text);
    });

    it('should stay as it is written when it is in the words of an intent link', () => {
      render(
        <IntentLinkContext value={vi.fn()}>
          <Markdown text=':intent-link[the :iframe[skills]{src=x}]{input="Show skills"}' />
        </IntentLinkContext>,
      );

      expect(screen.getByRole('button').textContent).toBe('the :iframe[skills]{src=x}');
    });
  });
});
