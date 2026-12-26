/**
 * The language of an answer, and what tells the page to follow it: the visitor asked for that language, wrote in it, or
 * neither (see `languageSource` in the contract).
 */
import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import { describe, expect, it, vi } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import { detectLanguageWithGoogle } from '../../src/controllers/nluController.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, scriptLlm } from './helpers/fakeChatProvider.ts';
import { detectDialogflowIntent, scriptIntent, scriptUnknownIntent } from './helpers/fakeDialogflow.ts';
import { ask, click, connectVisitor, openPage } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const FRENCH_QUESTION = 'Quels sont les loisirs de Robin pendant le weekend ?';

/** What the page reads of the language of an answer. */
const languageOf = ({ language, languageSource }: ServerResponses) => ({ language, languageSource });

async function storedLanguage(conversationId: string) {
  return (await ConversationModel.findById(conversationId).lean())?.language;
}

describe('the language of the page', () => {
  it('should be the one of the greeting, whatever the conversation spoke before', async () => {
    const visitor = await connectVisitor({ language: 'en' });

    const { answer } = await openPage(visitor, 'fr');

    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(await storedLanguage(visitor.conversationId)).toBe('fr');
  });

  it('should be the one of the answer, with nothing to follow, when the visitor writes in it', async () => {
    const visitor = await connectVisitor({ language: 'fr' });
    scriptIntent('question.hobbies');

    const { answer } = await ask(visitor, FRENCH_QUESTION);

    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: undefined });
  });
});

describe('a language that the visitor asks for', () => {
  it('should be the one of the conversation from then on when they click on its button', async () => {
    const visitor = await connectVisitor();

    const { answer } = await click(visitor, { payload: PAYLOADS.CHANGE_LANGUAGE, text: 'Français' });

    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'request' });
    expect(answer.responses.map(contentOf)).toContain('Langue changée.');
    expect(await storedLanguage(visitor.conversationId)).toBe('fr');
  });

  it.each([
    ['name the other one', { language: { stringValue: 'French' } }, 'fr'],
    ['name none', null, 'fr'],
    [
      'name the one of the page, which may be there for this visit only',
      { language: { stringValue: 'English' } },
      'en',
    ],
  ])('should be given as a request to the page when they %s', async (_name, parameters, language) => {
    const visitor = await connectVisitor({ language: 'en' });
    scriptIntent(INTENTS.Q_CHANGE_LANGUAGE, parameters);

    const { answer } = await ask(visitor, 'Change the language');

    expect(languageOf(answer)).toStrictEqual({ language, languageSource: 'request' });
    expect(await storedLanguage(visitor.conversationId)).toBe(language);
  });

  it('should change nothing when the site does not speak it', async () => {
    const visitor = await connectVisitor();
    scriptIntent(INTENTS.Q_CHANGE_LANGUAGE, { language: { stringValue: 'German' } });

    const { answer } = await ask(visitor, 'Speak German');

    expect(answer.responses.map(contentOf)).toStrictEqual(['Sorry, I only speak English and French.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'en', languageSource: undefined });
  });

  it('should be refused in French when they ask for it in French', async () => {
    const visitor = await connectVisitor({ language: 'en' });
    scriptUnknownIntent();
    scriptIntent(INTENTS.Q_CHANGE_LANGUAGE, { language: { stringValue: 'allemand' } });

    const { answer } = await ask(visitor, 'Est-ce que tu peux me parler en allemand maintenant ?');

    expect(answer.responses.map(contentOf)).toStrictEqual(['Désolé, je ne parle que français et anglais.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
  });
});

describe('a language that the visitor only writes in', () => {
  it('should be the one of a prepared answer, which Dialogflow finds at its second try', async () => {
    const visitor = await connectVisitor();
    scriptUnknownIntent();
    scriptIntent('question.hobbies');

    const { answer } = await ask(visitor, FRENCH_QUESTION);

    const languagesTried = detectDialogflowIntent.mock.calls.map(([, language]) => language);
    expect(languagesTried).toStrictEqual(['en', 'fr']);
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
    expect(answer.responses.map(contentOf)).toStrictEqual(['Robin aime la randonnée fictive.']);
    expect(await storedLanguage(visitor.conversationId)).toBe('fr');
  });

  it('should be told to the page as soon as the LLM starts to answer', async () => {
    const visitor = await connectVisitor();
    scriptLlm(ANY_ANSWER);

    const { start } = await ask(visitor, FRENCH_QUESTION);

    expect(start).toMatchObject({ keepWaiting: true, language: 'fr', languageSource: 'detection' });
  });

  it('should be the one of the error when the LLM writes nothing', async () => {
    const visitor = await connectVisitor();
    scriptLlm({}, {});

    const { answer } = await ask(visitor, FRENCH_QUESTION);

    expect(answer.responses.map(contentOf)).toStrictEqual(['Une erreur est survenue.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
  });

  it.each([
    ['fr', 'detection'],
    ['en', undefined],
  ])('should be answered in English when the site does not speak it, on a page in %s', async (page, languageSource) => {
    const visitor = await connectVisitor({ language: page });
    vi.mocked(detectLanguageWithGoogle).mockResolvedValueOnce('de');

    const { answer } = await ask(visitor, 'Was macht Robin am Wochenende gerne?');

    expect(answer.responses.map(contentOf)).toStrictEqual(['Sorry, I only speak English and French.']);
    expect(languageOf(answer)).toStrictEqual({ language: 'en', languageSource });
    expect(await storedLanguage(visitor.conversationId)).toBe('en');
  });
});
