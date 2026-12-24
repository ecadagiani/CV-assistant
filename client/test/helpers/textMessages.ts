/**
 * The messages that hold a text: as the server sends them, then as the page keeps them. The browser tests import the
 * first ones, so this file runs no code of the page.
 */
import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { AnswerMessage, VisitorMessage } from '../../src/store/exchanges';

export const DATE = '2026-12-07T10:00:00.000Z';

export const serverText = (id: string, content: string) =>
  ({ content, date: DATE, id, type: 'TEXT_RESPONSE' }) satisfies ServerMessage;

export const serverLlmText = (id: string, text: string) =>
  ({ content: { isVerified: false, text }, date: DATE, id, type: 'LLM_RESPONSE' }) satisfies ServerMessage;

export const storedText = (id: string, content: string) =>
  ({ ...serverText(id, content), date: new Date(DATE), isOwn: false }) satisfies AnswerMessage;

export const storedLlmText = (id: string, text: string) =>
  ({ ...serverLlmText(id, text), date: new Date(DATE), isOwn: false }) satisfies AnswerMessage;

export const storedQuestion = (id: string, text: string) =>
  ({
    content: { content: { text }, language: 'en', type: 'DEFAULT' },
    date: new Date(DATE),
    id,
    isOwn: true,
    type: 'USER_MESSAGE',
  }) satisfies VisitorMessage;
