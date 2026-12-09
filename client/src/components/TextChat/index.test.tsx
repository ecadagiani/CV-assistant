import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import i18n from '../../i18n/index.ts';
import TextChat from './index.tsx';
import { IntentLinkContext } from './intentLinkContext.ts';

/** Renders the text with a spy as the handler of the intent links. */
function renderWithIntentLinkHandler(text: string) {
  const onIntentLink = vi.fn();
  render(
    <IntentLinkContext value={onIntentLink}>
      <TextChat text={text} />
    </IntentLinkContext>,
  );
  return onIntentLink;
}

describe('TextChat', () => {
  it('renders the markdown of the text in the language of the visitor', async () => {
    render(<TextChat text={{ en: 'Hello **Sam**', fr: 'Bonjour **Sam**' }} />);
    expect(screen.getByText('Sam').tagName).toBe('STRONG');
    expect(screen.getByText(/Hello/)).toBeDefined();

    await act(() => i18n.changeLanguage('fr'));

    expect(screen.getByText(/Bonjour/)).toBeDefined();
  });

  it('turns an intent-link directive into a button that hands its input and payload to the handler', () => {
    const onIntentLink = renderWithIntentLinkHandler(
      'See :intent-link[the skills]{input="Show skills" payload=skills autoSend=true}',
    );

    fireEvent.click(screen.getByRole('button', { name: 'the skills' }));

    expect(onIntentLink).toHaveBeenCalledExactlyOnceWith({ autoSend: true, input: 'Show skills', payload: 'skills' });
  });

  it('sends by default, and not when autoSend is false', () => {
    const onIntentLink = renderWithIntentLinkHandler(
      ':intent-link[skills]{input="Show skills"} :intent-link[experience]{input="Show experience" payload=experience autoSend=false}',
    );

    fireEvent.click(screen.getByRole('button', { name: 'skills' }));
    fireEvent.click(screen.getByRole('button', { name: 'experience' }));

    expect(onIntentLink.mock.calls).toStrictEqual([
      [{ autoSend: true, input: 'Show skills', payload: undefined }],
      [{ autoSend: false, input: 'Show experience', payload: 'experience' }],
    ]);
  });

  it('renders the link as plain text when intent links are disabled', () => {
    render(<TextChat disableIntentLink text=':intent-link[the skills]{input="Show skills" payload=skills}' />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('the skills')).toBeDefined();
  });

  it('renders the link as plain text when the handler of the context is null', () => {
    render(
      <IntentLinkContext value={null}>
        <TextChat text=':intent-link[the skills]{input="Show skills" payload=skills}' />
      </IntentLinkContext>,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('the skills')).toBeDefined();
  });

  it('refuses to render an intent link outside IntentLinkContext', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => render(<TextChat text=':intent-link[the skills]{input="Show skills"}' />)).toThrow(
      'useIntentLinkHandler must be used within IntentLinkContext',
    );
  });
});
