/**
 * The language of an answer, and what the page is told of it: the visitor asked for it, only wrote in it, or neither
 * (see `languageSource` in the contract).
 */
import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import { describe, expect, it, vi } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { Visitor } from './helpers/chatClient.ts';

import { detectDialogflowIntent, detectLanguageWithGoogle } from '../../src/controllers/nluController.ts';
import { rateLimiters } from '../../src/infra/rateLimiters.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { askLlm, askLlmTurns } from './helpers/askLlm.ts';
import {
  ask,
  connectVisitor,
  contentOf,
  eventsAfter,
  nextEvent,
  scriptFallbackIntent,
  scriptIntent,
  useChatServer,
} from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { streamChat } from './helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

const FRENCH_QUESTION = 'Quels sont les loisirs de Robin pendant le weekend ?';

/** What the page reads of the language of an answer. */
const languageOf = ({ language, languageSource }: ServerResponses) => ({ language, languageSource });

const conversationLanguage = async ({ conversationId }: Visitor) =>
  (await ConversationModel.findById(conversationId).lean())?.language;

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

    expect(vi.mocked(detectDialogflowIntent).mock.calls.map((call) => call[1] as unknown)).toStrictEqual(['en', 'fr']);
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
    vi.mocked(detectLanguageWithGoogle).mockResolvedValueOnce('de');

    const answer = await ask(visitor, { text: 'Was macht Robin am Wochenende gerne?' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['Sorry, I only speak English and French.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'en', languageSource });
    expect(await conversationLanguage(visitor)).toBe('en');
  });
});

describe('an answer that comes once the visitor has asked something else', () => {
  type Intent = Awaited<ReturnType<typeof detectDialogflowIntent>>;
  const HOBBIES: Intent = { intent: { displayName: 'question.hobbies' }, parameters: null };
  const FALLBACK: Intent = { intent: { displayName: 'Default Fallback Intent', isFallback: true }, parameters: null };
  const askFor = (name: string): Intent => ({
    intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE },
    parameters: { language: { stringValue: name } },
  });

  /** Sends a question that Dialogflow takes long to understand. Gives what ends its work. */
  async function askSlowly({ socket, userId }: Visitor, text: string) {
    let understand: (intent: Intent) => void = () => undefined;
    const understood = new Promise<Intent>((resolve) => {
      understand = resolve;
    });
    vi.mocked(detectDialogflowIntent).mockReturnValueOnce(understood);
    const callCount = vi.mocked(detectDialogflowIntent).mock.calls.length;
    // the server takes another question of a visitor once the one before is 6 seconds old
    await rateLimiters.replyPerUser.memory.delete(userId);
    socket.emit('send_userMessage', { content: { text }, language: 'en', type: 'DEFAULT' });
    await vi.waitFor(() => {
      expect(detectDialogflowIntent).toHaveBeenCalledTimes(callCount + 1);
    });
    return understand;
  }

  // the page follows the last thing that they did: the answer to the first question gives it nothing to follow
  it.each([
    ['who writes in French, then in English', FRENCH_QUESTION, FALLBACK, HOBBIES, undefined],
    ['who asks for French, then for English', 'Speak French', askFor('French'), askFor('English'), 'request'],
    ['who asks for French, then something else in English', 'Speak French', askFor('French'), HOBBIES, undefined],
  ])('does not change the page of a visitor %s', async (_case, firstText, first, second, languageSource) => {
    const visitor = await connectVisitor({ language: 'en' });
    const understandFirst = await askSlowly(visitor, firstText);
    const understandSecond = await askSlowly(visitor, 'What does Robin do on weekends?');

    const lateAnswer = nextEvent(visitor.socket);
    // the French question is tried again in French
    if (first === FALLBACK) scriptIntent('question.hobbies');
    understandFirst(first);
    expect(languageOf(await lateAnswer)).toStrictEqual({ language: 'fr', languageSource: undefined });

    const lastAnswer = nextEvent(visitor.socket);
    understandSecond(second);
    expect(languageOf(await lastAnswer)).toStrictEqual({ language: 'en', languageSource });
  });

  it.each([
    ['that the LLM writes', ['Robin ', 'navigue.'], { isVerified: false, text: 'Robin navigue.' }],
    ['that is an error', [], 'Une erreur est survenue.'],
  ])('does not change the page: one %s', async (_case, texts, content) => {
    const visitor = await connectVisitor({ language: 'en' });
    let startWriting: () => void = () => undefined;
    const start = new Promise<void>((resolve) => {
      startWriting = resolve;
    });
    streamChat.mockImplementation(async function* writeLate() {
      await start;
      for (const text of texts) yield { text, type: 'text' };
    });
    const understandFirst = await askSlowly(visitor, FRENCH_QUESTION);
    scriptFallbackIntent();
    understandFirst(FALLBACK);
    await vi.waitFor(() => {
      expect(streamChat).toHaveBeenCalled();
    });
    const understandSecond = await askSlowly(visitor, 'What does Robin do on weekends?');
    const lastAnswer = nextEvent(visitor.socket);
    understandSecond(HOBBIES);
    await lastAnswer;

    const lateAnswer = eventsAfter(visitor, 2);
    startWriting();

    const events = await lateAnswer;
    expect(events.map(({ keepWaiting }) => keepWaiting)).toStrictEqual([true, undefined]);
    expect(events.map(languageOf)).toStrictEqual([
      { language: 'fr', languageSource: undefined },
      { language: 'fr', languageSource: undefined },
    ]);
    expect(events[1]?.responses.map(contentOf)).toStrictEqual([content]);
  });
});
