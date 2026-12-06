import { describe, expect, it, vi } from 'vitest';

import { INTENTS } from '#resources/constants/intents.js';
import { PAYLOADS } from '#resources/constants/payloads.js';

import {
  fakeConversation,
  fakeMessage,
  payloadMessage,
  runMiddleware,
  textMessage,
} from '../../test/helpers/chatFakes.ts';
import { USER_MESSAGE_TYPE } from '../constants.js';
import { detectLanguageGT, detectLanguageLocal, DFdetectIntent } from '../controllers/nluController.js';
import findIntentMiddleware from './findIntent.js';

vi.mock(import('../controllers/settingController.js'), () => import('../../test/helpers/fakeSettings.ts'));
vi.mock(import('../utils/logger.js'));
vi.mock(import('../controllers/nluController.js'), async (importOriginal) => ({
  ...(await importOriginal()),
  detectLanguageGT: vi.fn(() => Promise.resolve(null)),
  detectLanguageLocal: vi.fn(() => null),
  DFdetectIntent: vi.fn(),
}));

const LONG_TEXT = 'What does Robin do on weekends?';
const fallback = { intent: { displayName: 'Default Fallback Intent', isFallback: true }, parameters: null };
const hobbies = { intent: { displayName: INTENTS.Q_HOBBIES, isFallback: false }, parameters: { a: 1 } };

function dialogflowAnswers(...answers: unknown[]): void {
  for (const answer of answers) vi.mocked(DFdetectIntent).mockResolvedValueOnce(answer as never);
}

describe('findIntent middleware', () => {
  it.each([
    ['a button', payloadMessage(PAYLOADS.SUMMARY)],
    ['the opening of the chat', fakeMessage({ userMessage: { type: USER_MESSAGE_TYPE.INITIATE } })],
    ['the contact form', fakeMessage({ userMessage: { content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND } })],
  ])('does not look for an intent on %s', async (_label, message) => {
    const { passed } = await runMiddleware(findIntentMiddleware, message);

    expect(passed).toBe(message);
    expect(message.intent).toBeUndefined();
    expect(vi.mocked(DFdetectIntent)).not.toHaveBeenCalled();
  });

  it.each([
    ['test', INTENTS.TEST], // fullEqual
    ['  Hello World  ', INTENTS.TEST], // fullEqual after trim and lowercase
    ['hello-world!', INTENTS.TEST], // regex
    ['abcdef', INTENTS.TEST], // letter sequence regex
    ['ls -la', INTENTS.Q_ALL_POSSIBILITIES], // firstWord
    ['Man page please', INTENTS.Q_ALL_POSSIBILITIES], // firstWord, lowercased
  ])('recognizes the static intent of %j without Dialogflow', async (text, displayName) => {
    const message = textMessage(text);

    await runMiddleware(findIntentMiddleware, message);

    expect(message.intent).toStrictEqual({ displayName });
    expect(vi.mocked(DFdetectIntent)).not.toHaveBeenCalled();
  });

  it('keeps the intent and parameters of Dialogflow, in the language of the message', async () => {
    const conversation = { _id: 'c', user: { _id: 'u' } };
    const message = textMessage('hobbies?', { language: 'fr' });
    dialogflowAnswers(hobbies);

    await runMiddleware(findIntentMiddleware, message, { conversation: fakeConversation(conversation) });

    expect(vi.mocked(DFdetectIntent)).toHaveBeenCalledWith(expect.objectContaining(conversation), 'fr', 'hobbies?');
    expect(message).toMatchObject({ detectedLanguage: null, intent: hobbies.intent, parameters: hobbies.parameters });
  });

  it('does not detect the language of a text under 10 characters or 3 words', async () => {
    dialogflowAnswers(fallback, fallback);

    await runMiddleware(findIntentMiddleware, textMessage('two words here'.slice(0, 9)));
    await runMiddleware(findIntentMiddleware, textMessage('only twowordshere'));

    expect(vi.mocked(detectLanguageLocal)).not.toHaveBeenCalled();
  });

  it('uses the local detection when it finds a supported language, without Google Translate', async () => {
    vi.mocked(detectLanguageLocal).mockReturnValueOnce('fr');
    dialogflowAnswers(hobbies);
    const message = textMessage(LONG_TEXT);

    await runMiddleware(findIntentMiddleware, message);

    expect(message.detectedLanguage).toBe('fr');
    expect(vi.mocked(detectLanguageGT)).not.toHaveBeenCalled();
  });

  it('asks Google Translate when the local detection finds no supported language', async () => {
    vi.mocked(detectLanguageLocal).mockReturnValueOnce('de');
    vi.mocked(detectLanguageGT).mockResolvedValueOnce('es');
    dialogflowAnswers(hobbies);
    const message = textMessage(LONG_TEXT);

    await runMiddleware(findIntentMiddleware, message);

    expect(message.detectedLanguage).toBe('es');
  });

  it('falls back on the local detection when Google Translate takes longer than DETECT_LANGUAGE_TIMEOUT', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(detectLanguageLocal).mockReturnValueOnce('de');
      vi.mocked(detectLanguageGT).mockReturnValueOnce(new Promise(() => undefined));
      dialogflowAnswers(hobbies);
      const message = textMessage(LONG_TEXT);

      const run = runMiddleware(findIntentMiddleware, message);
      await vi.advanceTimersByTimeAsync(1000);
      await run;

      expect(message.detectedLanguage).toBe('de');
    } finally {
      vi.useRealTimers();
    }
  });

  it('retries Dialogflow in the other language when it falls back and the text is in another language', async () => {
    vi.mocked(detectLanguageLocal).mockReturnValueOnce('fr');
    dialogflowAnswers(fallback, hobbies);
    const message = textMessage(LONG_TEXT, { language: 'en' });

    await runMiddleware(findIntentMiddleware, message);

    expect(vi.mocked(DFdetectIntent).mock.calls.map((call) => call[1] as unknown)).toStrictEqual(['en', 'fr']);
    expect(message).toMatchObject({
      detectedLanguage: 'fr',
      intent: hobbies.intent,
      isDifferentLanguage: true,
      isSupportedLanguage: true,
      parameters: hobbies.parameters,
    });
  });

  it('keeps the detected language, flagged unsupported, when the retry falls back too', async () => {
    vi.mocked(detectLanguageLocal).mockReturnValueOnce('de');
    vi.mocked(detectLanguageGT).mockResolvedValueOnce('de');
    dialogflowAnswers(fallback, fallback);
    const message = textMessage(LONG_TEXT, { language: 'fr' });

    await runMiddleware(findIntentMiddleware, message);

    expect(vi.mocked(DFdetectIntent).mock.calls.map((call) => call[1] as unknown)).toStrictEqual(['fr', 'en']);
    expect(message).toMatchObject({
      detectedLanguage: 'de',
      intent: fallback.intent,
      isDifferentLanguage: true,
      isSupportedLanguage: false,
    });
  });

  it('does not retry when Dialogflow recognized the text, even in another language', async () => {
    vi.mocked(detectLanguageLocal).mockReturnValueOnce('fr');
    dialogflowAnswers(hobbies);
    const message = textMessage(LONG_TEXT, { language: 'en' });

    await runMiddleware(findIntentMiddleware, message);

    expect(vi.mocked(DFdetectIntent)).toHaveBeenCalledOnce();
    expect(message.isDifferentLanguage).toBeUndefined();
  });

  it('lets a Dialogflow error reach the error middleware', async () => {
    vi.mocked(DFdetectIntent).mockRejectedValueOnce(new Error('DEADLINE_EXCEEDED'));

    await expect(runMiddleware(findIntentMiddleware, textMessage(LONG_TEXT))).rejects.toThrow('DEADLINE_EXCEEDED');
  });
});
