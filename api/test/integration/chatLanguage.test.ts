/**
 * The language of an answer, and what the page is told of it: the visitor asked for it, only wrote in it, or neither
 * (see `languageSource` in the contract).
 */
import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import { describe, expect, it, vi } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { Visitor } from '../helpers/chatClient.ts';

import { detectLanguageGT, DFdetectIntent } from '../../src/controllers/nluController/index.ts';
import Conversation from '../../src/models/conversation/index.ts';
import { askLlm, askLlmTurns } from '../helpers/askLlm.ts';
import {
  ask,
  connectVisitor,
  contentOf,
  nextEvent,
  scriptFallbackIntent,
  scriptIntent,
  useChatServer,
} from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';

useTestDatabase();
useChatServer();

const FRENCH_QUESTION = 'Quels sont les loisirs de Robin pendant le weekend ?';

/** What the page reads of the language of an answer. */
const languageOf = ({ language, languageSource }: ServerResponses) => ({ language, languageSource });

const conversationLanguage = async ({ conversationId }: Visitor) =>
  (await Conversation.findById(conversationId).lean())?.language;

/** The next text asks for a language in the chat: the one it names, if any. */
function scriptLanguageRequest(name?: string): void {
  scriptIntent(INTENTS.Q_CHANGE_LANGUAGE, name ? { parameters: { language: { stringValue: name } } } : {});
}

describe('the language of the page', () => {
  it('is the one of the greeting, whatever the conversation spoke before', async () => {
    const visitor = await connectVisitor({ language: 'en' });

    const greeting = nextEvent(visitor.socket);
    visitor.socket.emit('send_init', { conversationId: visitor.conversationId, language: 'fr' });

    expect(languageOf(await greeting)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(await conversationLanguage(visitor)).toBe('fr');
  });

  it('is repeated by the answer to a question that is written in it', async () => {
    const visitor = await connectVisitor({ language: 'fr' });
    scriptIntent('question.hobbies');

    const answer = await ask(visitor, { text: FRENCH_QUESTION });

    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: undefined });
  });
});

describe('a language that the visitor asks for in the chat', () => {
  it('is the other one on the button, and the one of the conversation from then on', async () => {
    const visitor = await connectVisitor();

    const answer = await ask(visitor, { payload: PAYLOADS.CHANGE_LANGUAGE, text: 'Français' });

    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'request' });
    expect(answer.responses.map(contentOf)).toContain('Langue changée.');
    expect(await conversationLanguage(visitor)).toBe('fr');
  });

  it.each([
    ['the other one', 'French', 'fr'],
    ['the other one, when they name none', undefined, 'fr'],
    ['the one of the page, which it may only have for this visit', 'English', 'en'],
  ])('is told apart from one that is only repeated: %s', async (_case, name, language) => {
    const visitor = await connectVisitor({ language: 'en' });
    scriptLanguageRequest(name);

    const answer = await ask(visitor, { text: 'Change the language' });

    expect(languageOf(answer)).toStrictEqual({ language, languageSource: 'request' });
    expect(await conversationLanguage(visitor)).toBe(language);
  });

  it('changes nothing when the site does not speak it', async () => {
    const visitor = await connectVisitor();
    scriptLanguageRequest('German');

    const answer = await ask(visitor, { text: 'Speak German' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['Sorry, I only speak English and French.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'en', languageSource: undefined });
  });

  it('is refused in the language of the request', async () => {
    const visitor = await connectVisitor({ language: 'en' });
    scriptFallbackIntent();
    scriptLanguageRequest('allemand');

    const answer = await ask(visitor, { text: 'Est-ce que tu peux me parler en allemand maintenant ?' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['Désolé, je ne parle que français et anglais.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
  });
});

describe('a language that the visitor only writes in', () => {
  it('is found by a second try of Dialogflow, and the one of the prepared answer', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    scriptIntent('question.hobbies');

    const answer = await ask(visitor, { text: FRENCH_QUESTION });

    expect(vi.mocked(DFdetectIntent).mock.calls.map((call) => call[1] as unknown)).toStrictEqual(['en', 'fr']);
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
    expect(answer.responses.map(contentOf)).toStrictEqual(['Robin aime la randonnée fictive.']);
    expect(await conversationLanguage(visitor)).toBe('fr');
  });

  it('is known from the start of the answer of the LLM', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();

    const { events } = await askLlm(visitor, FRENCH_QUESTION);

    const [, start] = events.find(([name]) => name === 'send_responses') ?? [];
    expect(start).toMatchObject({ keepWaiting: true, language: 'fr', languageSource: 'detection' });
  });

  it('is also the one of an error', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();

    // the LLM writes nothing
    const { answer } = await askLlmTurns(visitor, FRENCH_QUESTION, [{}, {}]);

    expect(answer.responses.map(contentOf)).toStrictEqual(['Une erreur est survenue.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
  });

  it.each([
    ['fr', 'detection'],
    ['en', undefined],
  ])('gives English when the site does not speak it, on a page in %s', async (language, languageSource) => {
    const visitor = await connectVisitor({ language });
    scriptFallbackIntent();
    scriptFallbackIntent();
    vi.mocked(detectLanguageGT).mockResolvedValueOnce('de');

    const answer = await ask(visitor, { text: 'Was macht Robin am Wochenende gerne?' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['Sorry, I only speak English and French.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'en', languageSource });
    expect(await conversationLanguage(visitor)).toBe('en');
  });
});
