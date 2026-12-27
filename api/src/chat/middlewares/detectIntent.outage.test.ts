/** What detectIntent does when Dialogflow fails, alone or with Google Translate: both use the same Google credentials. */
import { describe, expect, it, vi } from 'vitest';

import { CONVERSATION_ID, fakeContext, textMessage, USER_ID } from '../../../test/helpers/chatFakes.ts';
import {
  detectDialogflowIntent,
  detectLanguageLocally,
  detectLanguageWithGoogle,
} from '../../controllers/nluController.ts';
import { logError } from '../../utils/logger.ts';
import { detectIntent } from './detectIntent.ts';

vi.mock('../../controllers/nluController.ts', () => ({
  detectDialogflowIntent: vi.fn(() => Promise.reject(new Error('DEADLINE_EXCEEDED'))),
  detectLanguageLocally: vi.fn(() => null),
  detectLanguageWithGoogle: vi.fn(() => Promise.reject(new Error('UNAUTHENTICATED'))),
}));

describe('detectIntent, when Dialogflow fails', () => {
  it('should go on without an intent', async () => {
    const message = textMessage('hobbies?');
    const next = vi.fn();

    await detectIntent(fakeContext({ message }), next);

    expect(next).toHaveBeenCalledOnce();
    expect(message).not.toHaveProperty('intent');
  });

  it('should log the failure', async () => {
    await detectIntent(fakeContext({ message: textMessage('hobbies?') }), vi.fn());

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      { conversationId: CONVERSATION_ID, userId: USER_ID },
      'Dialogflow failed',
      new Error('DEADLINE_EXCEEDED'),
    );
  });

  it('should not ask Dialogflow a second time when the first call failed', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    const message = textMessage('Que fait Robin le week-end ?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(detectDialogflowIntent).toHaveBeenCalledOnce();
  });

  it('should keep what the first call gave when only the second one fails', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    vi.mocked(detectDialogflowIntent).mockResolvedValueOnce({
      intent: { displayName: 'Default Fallback Intent', isFallback: true },
      parameters: null,
    });
    const message = textMessage('Que fait Robin le week-end ?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message).toMatchObject({
      detectedLanguage: 'fr',
      intent: { displayName: 'Default Fallback Intent' },
      isDifferentLanguage: true,
      isSupportedLanguage: true,
    });
  });
});

describe('detectIntent, for the language of the text when Dialogflow fails', () => {
  it('should follow the other language of the site', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    const message = textMessage('Que fait Robin le week-end ?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message).toMatchObject({ detectedLanguage: 'fr', isDifferentLanguage: true, isSupportedLanguage: true });
  });

  it('should store the language of the page, and no difference, when the text is in it', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('fr');
    const message = textMessage('Que fait Robin le week-end ?', { language: 'fr' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBe('fr');
    expect(message).not.toHaveProperty('isDifferentLanguage');
    expect(message).not.toHaveProperty('isSupportedLanguage');
  });

  it.each([
    ['is another one than those of the site', 'la'],
    ['is unknown', null],
  ])('should store no language when the local guess %s and Google fails too', async (_case, localLanguage) => {
    vi.mocked(detectLanguageLocally).mockReturnValue(localLanguage);
    const message = textMessage('Tu connais React et Node ?', { language: 'fr' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBeNull();
    expect(message).not.toHaveProperty('isDifferentLanguage');
    expect(message).not.toHaveProperty('isSupportedLanguage');
  });

  it('should follow the other language of the site when Google finds it, whatever the local guess', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('la');
    vi.mocked(detectLanguageWithGoogle).mockResolvedValue('fr');
    const message = textMessage('Tu connais React et Node ?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message).toMatchObject({ detectedLanguage: 'fr', isDifferentLanguage: true, isSupportedLanguage: true });
  });

  it('should store no language when Google finds one that the site does not speak', async () => {
    vi.mocked(detectLanguageLocally).mockReturnValue('la');
    vi.mocked(detectLanguageWithGoogle).mockResolvedValue('de');
    const message = textMessage('Kennst du React und Node?', { language: 'en' });

    await detectIntent(fakeContext({ message }), vi.fn());

    expect(message.detectedLanguage).toBeNull();
    expect(message).not.toHaveProperty('isDifferentLanguage');
    expect(message).not.toHaveProperty('isSupportedLanguage');
  });
});
