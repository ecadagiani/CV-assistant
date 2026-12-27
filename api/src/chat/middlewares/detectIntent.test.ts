import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CONVERSATION_ID,
  fakeContext,
  fakeConversation,
  fakeMessage,
  payloadMessage,
  stringParameter,
  textMessage,
  USER_ID,
} from '../../../test/helpers/chatFakes.ts';
import {
  detectDialogflowIntent,
  detectLanguageLocally,
  detectLanguageWithGoogle,
} from '../../controllers/nluController.ts';
import { getSetting } from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger.ts';
import { detectIntent, findStaticIntent } from './detectIntent.ts';

const FALLBACK = { intent: { displayName: 'Default Fallback Intent', isFallback: true }, parameters: null };
const HOBBIES = { intent: { displayName: 'question.hobbies', isFallback: false }, parameters: null };

vi.mock('../../controllers/nluController.ts', () => ({
  detectDialogflowIntent: vi.fn(() => Promise.resolve(HOBBIES)),
  detectLanguageLocally: vi.fn(() => null),
  detectLanguageWithGoogle: vi.fn(() => Promise.resolve(null)),
}));

afterEach(() => {
  vi.useRealTimers();
});

describe('findStaticIntent', () => {
  it.each([
    ['test', 'test'],
    ['  Hello World  ', 'test'],
    ['hello-world!', 'test'],
    ['abcdef', 'test'],
    ['ls -la', 'question.all_possibilities'],
    ['Man page please', 'question.all_possibilities'],
  ])('should read "%s" as the intent %s', (text, displayName) => {
    expect(findStaticIntent(text)).toStrictEqual({ intent: { displayName } });
  });

  it('should leave the other texts to Dialogflow', () => {
    expect(findStaticIntent('What does Robin do on weekends?')).toBeUndefined();
  });
});

describe('detectIntent', () => {
  it('should store the intent that Dialogflow finds in the language of the message', async () => {
    vi.mocked(detectDialogflowIntent).mockResolvedValue({
      intent: { displayName: 'question.company_experience', isFallback: false },
      parameters: stringParameter('company', 'globex'),
    });
    const conversation = fakeConversation();
    const message = textMessage('chez Globex ?', { language: 'fr' });

    await detectIntent(fakeContext({ conversation, message }), vi.fn());

    expect(detectDialogflowIntent).toHaveBeenCalledExactlyOnceWith(conversation, 'fr', 'chez Globex ?');
    expect(message).toMatchObject({
      intent: { displayName: 'question.company_experience' },
      parameters: { company: { stringValue: 'globex' } },
    });
  });

  it('should not ask Dialogflow about a text that has a static intent', async () => {
    const message = textMessage('ping');

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.intent).toStrictEqual({ displayName: 'test' });
    expect(detectDialogflowIntent).not.toHaveBeenCalled();
  });

  it.each([
    ['a click on a button', payloadMessage('summary')],
    ['the contact form', fakeMessage({ userMessage: { content: { body: 'Hello' }, type: 'CONTACT_SIMPLE_SEND' } })],
  ])('should not ask Dialogflow about %s', async (_case, message) => {
    const next = vi.fn();

    await detectIntent(fakeContext({ message }), next);

    expect(detectDialogflowIntent).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('detectIntent, when Dialogflow fails', () => {
  it('should go on without an intent', async () => {
    vi.mocked(detectDialogflowIntent).mockRejectedValue(new Error('DEADLINE_EXCEEDED'));
    const message = textMessage('hobbies?');
    const next = vi.fn();

    await detectIntent(fakeContext({ message }), next);

    expect(next).toHaveBeenCalledOnce();
    expect(message).not.toHaveProperty('intent');
  });

  it('should log the failure', async () => {
    vi.mocked(detectDialogflowIntent).mockRejectedValue(new Error('DEADLINE_EXCEEDED'));

    await detectIntent(fakeContext({ message: textMessage('hobbies?') }), vi.fn());

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      { conversationId: CONVERSATION_ID, userId: USER_ID },
      'Dialogflow failed',
      new Error('DEADLINE_EXCEEDED'),
    );
  });

  it.each([
    ['fr', true],
    ['de', false],
  ])('should still tell that the text is in %s, after a single call', async (detectedLanguage, isSupportedLanguage) => {
    vi.mocked(detectLanguageLocally).mockReturnValue(detectedLanguage);
    vi.mocked(detectLanguageWithGoogle).mockResolvedValue(detectedLanguage);
    vi.mocked(detectDialogflowIntent).mockRejectedValue(new Error('DEADLINE_EXCEEDED'));
    const message = textMessage('A text in another language', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message).toMatchObject({ detectedLanguage, isDifferentLanguage: true, isSupportedLanguage });
    expect(detectDialogflowIntent).toHaveBeenCalledOnce();
  });

  it('should keep what the first call gave when only the second one fails', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    vi.mocked(detectDialogflowIntent).mockResolvedValueOnce(FALLBACK).mockRejectedValueOnce(new Error('UNAVAILABLE'));
    const message = textMessage('Que fait Robin le week-end ?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message).toMatchObject({
      detectedLanguage: 'fr',
      intent: { displayName: 'Default Fallback Intent' },
      isDifferentLanguage: true,
    });
  });
});

describe('detectIntent, for the language of the text', () => {
  it('should trust the local detection when it finds a language of the site', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    const message = textMessage('Que fait Robin le week-end ?');

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBe('fr');
    expect(detectLanguageWithGoogle).not.toHaveBeenCalled();
  });

  it.each([null, 'de'])('should ask Google when the local detection finds %s', async (localLanguage) => {
    vi.mocked(detectLanguageLocally).mockReturnValue(localLanguage);
    vi.mocked(detectLanguageWithGoogle).mockResolvedValue('es');
    const message = textMessage('¿Qué hace Robin el fin de semana?');

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBe('es');
  });

  it('should keep the local detection when Google does not answer within DETECT_LANGUAGE_TIMEOUT', async () => {
    vi.useFakeTimers();
    vi.mocked(getSetting).mockResolvedValue(500);
    vi.mocked(detectLanguageLocally).mockReturnValue('de');
    vi.mocked(detectLanguageWithGoogle).mockReturnValue(new Promise(() => undefined));
    const message = textMessage('Was macht Robin am Wochenende?');

    const detection = detectIntent(fakeContext({ message }), vi.fn());
    await vi.advanceTimersByTimeAsync(500);
    await detection;

    expect(message.detectedLanguage).toBe('de');
  });

  it.each([
    ['under 10 characters', 'a b c d'],
    ['of 2 words', 'only twowordshere'],
  ])('should not guess the language of a text %s', async (_case, text) => {
    const message = textMessage(text);

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBeNull();
    expect(detectLanguageLocally).not.toHaveBeenCalled();
  });
});

describe('detectIntent, for a text in another language than the page', () => {
  it('should store what Dialogflow understands in the other language of the site', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    vi.mocked(detectDialogflowIntent).mockResolvedValueOnce(FALLBACK).mockResolvedValueOnce(HOBBIES);
    const message = textMessage('Que fait Robin le week-end ?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(detectDialogflowIntent).toHaveBeenLastCalledWith(expect.anything(), 'fr', 'Que fait Robin le week-end ?');
    expect(message).toMatchObject({
      detectedLanguage: 'fr',
      intent: { displayName: 'question.hobbies' },
      isDifferentLanguage: true,
      isSupportedLanguage: true,
    });
  });

  it('should tell that the site does not speak the language when Dialogflow understands in none', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('de');
    vi.mocked(detectLanguageWithGoogle).mockResolvedValue('de');
    vi.mocked(detectDialogflowIntent).mockResolvedValue(FALLBACK);
    const message = textMessage('Was macht Robin am Wochenende?', { language: 'fr' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message).toMatchObject({
      detectedLanguage: 'de',
      intent: { displayName: 'Default Fallback Intent' },
      isDifferentLanguage: true,
      isSupportedLanguage: false,
    });
  });

  it('should correct the detected language when Dialogflow understands the text in the other one of the site', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('pt');
    vi.mocked(detectLanguageWithGoogle).mockResolvedValue('pt');
    vi.mocked(detectDialogflowIntent).mockResolvedValueOnce(FALLBACK).mockResolvedValueOnce(HOBBIES);
    const message = textMessage('Robin et ses loisirs', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBe('fr');
  });

  it.each([
    ['it understands the text at first', 'fr', HOBBIES],
    ['the text is in the language of the page', 'en', FALLBACK],
  ])('should ask Dialogflow only once when %s', async (_case, detectedLanguage, understood) => {
    vi.mocked(detectLanguageLocally).mockReturnValue(detectedLanguage);
    vi.mocked(detectDialogflowIntent).mockResolvedValue(understood);
    const message = textMessage('Robin on weekends?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(detectDialogflowIntent).toHaveBeenCalledOnce();
    expect(message.isDifferentLanguage).toBeUndefined();
  });
});
