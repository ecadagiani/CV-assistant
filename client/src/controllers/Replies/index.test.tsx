import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { buttonsState } from '../../store/buttons.ts';
import { answerState, incognitoState } from '../../store/chat.ts';
import { inputTypeState } from '../../store/input.ts';
import { messagesState, waitingMessageState } from '../../store/messages.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import MessageForm from '../MessageForm/index.tsx';
import Replies from './index.tsx';

const BUTTONS = [
  { id: 'button-1', payload: 'skills', text: { en: 'What are the skills of Alex?', fr: 'Que sait faire Alex ?' } },
  { id: 'button-2', payload: 'boats', text: 'Tell me about the boats' },
];

const group = () => screen.getByRole('group', { name: /^(Suggested replies|Réponses proposées)$/ });

function renderButtons(options: { isConnected?: boolean } = {}) {
  renderWithStore(<Replies />, options);
  setStoreValue(buttonsState, BUTTONS);
}

describe('Replies', () => {
  it('shows a short label where the payload has one, else the text of the server, in the current language', async () => {
    renderButtons();
    const labels = () =>
      within(group())
        .getAllByRole('button')
        .map((button) => button.textContent);
    expect(labels()).toStrictEqual(['Skills', 'Tell me about the boats']);

    await act(() => i18n.changeLanguage('fr'));
    expect(labels()).toStrictEqual(['Compétences', 'Tell me about the boats']);
  });

  it.each([
    ['all_possibilities', 'Other topics', 'Autres sujets'],
    ['contact_simple', 'Write to Eden', 'Écrire à Eden'],
    ['degree', 'Degrees', 'Diplômes'],
    ['experience', 'Experience', 'Expériences'],
    ['pdf_cv', 'Resume as PDF', 'CV en PDF'],
    ['pricing', 'Rates', 'Tarif'],
    ['rewards', 'Awards', 'Récompenses'],
    ['skills', 'Skills', 'Compétences'],
    ['social_links', 'Social networks', 'Réseaux sociaux'],
    ['summary', 'Summary', 'Résumé'],
  ])('says "%s" in a few words: "%s", "%s"', async (payload, en, fr) => {
    renderWithStore(<Replies />);
    setStoreValue(buttonsState, [{ id: 'button-1', payload, text: 'A long question of the server?' }]);
    expect(screen.getByRole('button').textContent).toBe(en);

    await act(() => i18n.changeLanguage('fr'));
    expect(screen.getByRole('button').textContent).toBe(fr);
  });

  it('sends the payload of the reply with the whole text of the server, not with its label', () => {
    renderButtons();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'What are the skills of Alex?' }, language: 'en', type: 'DEFAULT' },
    ]);
  });

  it('sends the text alone of a reply without payload, and shows it as a message of the visitor', () => {
    renderButtons();
    const text = 'What did Alex do before?';
    setStoreValue(buttonsState, [{ id: 'button-3', text: { en: text, fr: text } }]);

    fireEvent.click(screen.getByRole('button', { name: text }));

    // through JSON, as the socket sends it: a payload that is undefined does not leave the client
    expect(JSON.parse(JSON.stringify(fakeSocket.emittedPayloads('send_userMessage')))).toStrictEqual([
      { content: { text }, language: 'en', type: 'DEFAULT' },
    ]);
    expect(getStoreValue(messagesState)).toMatchObject([
      { content: { content: { text }, type: 'DEFAULT' }, isOwn: true, type: 'USER_MESSAGE' },
    ]);
  });

  it('has no button to press while an answer is awaited', () => {
    renderButtons();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));
    expect(screen.queryAllByRole('button')).toStrictEqual([]);
    expect(fakeSocket.emittedPayloads('send_userMessage')).toHaveLength(1);

    setStoreValue(answerState, 'none');
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('leaves its place to the contact form', () => {
    renderButtons();

    setStoreValue(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(screen.queryAllByRole('button')).toStrictEqual([]);
  });

  it('sends nothing while the socket is disconnected, with buttons that the keyboard still reaches', () => {
    renderButtons({ isConnected: false });

    const button = screen.getByRole('button', { name: 'Skills' });
    fireEvent.click(button);

    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button).toHaveProperty('disabled', false);
    expect(getStoreValue(waitingMessageState)).toBeNull();
  });

  it('has no button in incognito mode, where nothing is sent', () => {
    renderButtons();

    setStoreValue(incognitoState, true);

    expect(screen.queryAllByRole('button')).toStrictEqual([]);
  });

  it('lets the visitor type after a press, with a mouse', () => {
    matchQueries(MEDIA.fine);
    renderWithStore(
      <>
        <Replies />
        <MessageForm />
      </>,
    );
    setStoreValue(buttonsState, BUTTONS);
    const reply = screen.getByRole('button', { name: 'Skills' });
    reply.focus();

    fireEvent.click(reply);

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Your question' }));
  });
});
