import { Types } from 'mongoose';
import { beforeAll, describe, expect, it } from 'vitest';

import { fakeMessage, textMessage } from '../../../test/helpers/chatFakes.ts';
import { initI18n } from '../../infra/i18n.ts';
import {
  formatConversationToFront,
  formatErrorResponseToFront,
  formatModelMessageToFront,
  formatWaitingMessageToFront,
  getLanguageSource,
} from './sentResponses.ts';

beforeAll(async () => {
  await initI18n();
});

describe('formatModelMessageToFront', () => {
  it('should send the answer with its buttons, its input and its language', () => {
    const message = fakeMessage({
      _id: new Types.ObjectId('0000000000000000000000e1'),
      buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
      createdAt: new Date('2026-01-01T10:00:00Z'),
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      languageSource: 'request',
      responses: [{ content: 'Bonjour', type: 'TEXT_RESPONSE' }],
    });

    const answer = formatModelMessageToFront(message, { messages: [message] });

    expect(answer).toStrictEqual({
      buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
      completesResponseId: undefined,
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      languageSource: 'request',
      responses: [
        {
          content: 'Bonjour',
          date: new Date('2026-01-01T10:00:00Z'),
          id: '0000000000000000000000e1_response0',
          isUser: false,
          type: 'TEXT_RESPONSE',
        },
      ],
    });
  });
});

describe('getLanguageSource', () => {
  it.each([
    ['request', 'no message follows', '2026-01-01T09:00:00Z'],
    [undefined, 'the visitor has sent another message', '2026-01-01T11:00:00Z'],
  ])('should give %s when %s', (expected, _case, otherDate) => {
    const answered = fakeMessage({ createdAt: new Date('2026-01-01T10:00:00Z'), languageSource: 'request' });
    const other = fakeMessage({ createdAt: new Date(otherDate) });

    const languageSource = getLanguageSource(answered, { messages: [answered, other] });

    expect(languageSource).toBe(expected);
  });
});

describe('formatConversationToFront', () => {
  it('should put each question before its answer, the oldest first', () => {
    const newest = textMessage('Second question', {
      _id: new Types.ObjectId('0000000000000000000000e2'),
      createdAt: new Date('2026-01-02T10:00:00Z'),
      responses: [{ content: 'Second answer', type: 'TEXT_RESPONSE' }],
    });
    const oldest = textMessage('First question', {
      _id: new Types.ObjectId('0000000000000000000000e1'),
      createdAt: new Date('2026-01-01T10:00:00Z'),
      responses: [{ content: 'First answer', type: 'TEXT_RESPONSE' }, { type: 'RESTART' }],
    });

    const { responses } = formatConversationToFront({ messages: [newest, oldest] });

    expect(responses).toMatchObject([
      { content: { content: { text: 'First question' } }, id: '0000000000000000000000e1_user_message', isUser: true },
      { content: 'First answer', id: '0000000000000000000000e1_response0', isUser: false },
      { id: '0000000000000000000000e1_response1', isUser: false, type: 'RESTART' },
      { content: { content: { text: 'Second question' } }, id: '0000000000000000000000e2_user_message', isUser: true },
      { content: 'Second answer', id: '0000000000000000000000e2_response0', isUser: false },
    ]);
  });

  it('should give a question the language of its answer, not the one of the page', () => {
    const message = fakeMessage({
      language: 'fr',
      userMessage: { content: { text: 'Bonjour' }, language: 'en', type: 'DEFAULT' },
    });

    const { responses } = formatConversationToFront({ messages: [message] });

    expect(responses[0]).toMatchObject({
      content: { content: { text: 'Bonjour' }, language: 'fr', type: 'DEFAULT' },
      type: 'USER_MESSAGE',
    });
  });

  it('should offer the buttons, the input and the language of the last answer', () => {
    const oldAnswer = fakeMessage({
      createdAt: new Date('2026-01-01T09:00:00Z'),
      responses: [{ content: 'Hello', type: 'TEXT_RESPONSE' }],
    });
    const lastAnswer = fakeMessage({
      buttons: [{ payload: 'skills' }],
      createdAt: new Date('2026-01-01T10:00:00Z'),
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      languageSource: 'request',
      responses: [{ content: 'Bonjour', type: 'TEXT_RESPONSE' }],
    });
    const unanswered = fakeMessage({ createdAt: new Date('2026-01-01T11:00:00Z') });

    const conversation = formatConversationToFront({ messages: [oldAnswer, lastAnswer, unanswered] });

    expect(conversation).toMatchObject({
      buttons: [{ payload: 'skills' }],
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      languageSource: 'request',
    });
  });
});

describe('formatErrorResponseToFront', () => {
  it.each([
    ['fr', 'Une erreur est survenue.'],
    ['en', 'An error occurred.'],
    [undefined, 'An error occurred.'],
  ])('should say in the language %s that an error occurred', (language, content) => {
    const { responses } = formatErrorResponseToFront({ language });

    expect(responses).toMatchObject([{ content, type: 'TEXT_RESPONSE' }]);
  });

  it('should propose three questions', () => {
    const { buttons } = formatErrorResponseToFront({ language: 'en' });

    expect(buttons).toStrictEqual([
      { payload: 'summary', text: { en: 'Summary', fr: 'Résumé' } },
      { payload: 'experience', text: { en: 'Experience', fr: 'Expérience' } },
      { payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } },
    ]);
  });

  it('should say another text, with other buttons, when it is given them', () => {
    const answer = formatErrorResponseToFront({
      buttons: [],
      language: 'en',
      text: 'message:send_userMessage_limit_error',
    });

    expect(answer).toMatchObject({ buttons: [], responses: [{ content: 'You are sending messages too fast.' }] });
  });

  it('should replace the streamed response that it completes', () => {
    const answer = formatErrorResponseToFront({ completesResponseId: '0000000000000000000000e1_response0' });

    expect(answer).toMatchObject({
      completesResponseId: '0000000000000000000000e1_response0',
      responses: [{ id: '0000000000000000000000e1_response0' }],
    });
  });

  it('should be a response of its own when no response was streamed', () => {
    const { responses } = formatErrorResponseToFront({ language: 'en' });

    expect(responses[0]?.id).toMatch(/^error_/);
  });
});

describe('formatWaitingMessageToFront', () => {
  it('should show the message at once, while the page keeps waiting', () => {
    const waiting = formatWaitingMessageToFront([{ content: 'Let me think...', type: 'TEXT_RESPONSE' }]);

    expect(waiting).toMatchObject({
      keepWaiting: true,
      responses: [{ content: 'Let me think...', noDelay: true, type: 'TEXT_RESPONSE' }],
    });
  });

  it('should give each response its own id', () => {
    const { responses } = formatWaitingMessageToFront([{ content: 'Let me think...', type: 'TEXT_RESPONSE' }]);

    expect(responses[0]?.id).toMatch(/^waiting_/);
  });
});
