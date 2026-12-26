import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeConversation } from '../../test/helpers/chatFakes.ts';
import { TimeoutError } from '../utils/promise.ts';
import {
  detectDialogflowIntent,
  detectLanguageLocally,
  detectLanguageWithGoogle,
  getEntityValue,
} from './nluController.ts';
import { getSetting } from './settingController/index.ts';

const google = vi.hoisted(() => ({
  detect: vi.fn(),
  detectIntent: vi.fn(),
  initialize: vi.fn(() => Promise.resolve()),
  makeSessionPath: vi.fn(() => 'path/of/the/session'),
}));
vi.mock('@google-cloud/dialogflow', () => ({
  default: {
    SessionsClient: class {
      detectIntent = google.detectIntent;
      initialize = google.initialize;
      projectAgentEnvironmentUserSessionPath = google.makeSessionPath;
    },
  },
}));
vi.mock('@google-cloud/translate', () => ({
  default: {
    v2: {
      Translate: class {
        detect = google.detect;
      },
    },
  },
}));

afterEach(() => {
  vi.useRealTimers();
});

describe('detectDialogflowIntent', () => {
  it('should ask for the intent of the text in the session of the conversation', async () => {
    google.detectIntent.mockResolvedValue([{ queryResult: { intent: { displayName: 'question.hobbies' } } }]);

    await detectDialogflowIntent(fakeConversation(), 'fr', 'Tes loisirs ?');

    expect(google.makeSessionPath).toHaveBeenCalledExactlyOnceWith(
      'test-project',
      'test-environment',
      '0000000000000000000000a1', // the id of the user
      '0000000000000000000000c1', // the id of the conversation
    );
    expect(google.detectIntent).toHaveBeenCalledExactlyOnceWith({
      queryInput: { text: { languageCode: 'fr', text: 'Tes loisirs ?' } },
      session: 'path/of/the/session',
    });
  });

  it('should give the intent and its parameters', async () => {
    google.detectIntent.mockResolvedValue([
      {
        queryResult: {
          intent: { displayName: 'question.company_experience', isFallback: false },
          parameters: { fields: { company: { stringValue: 'globex' } } },
        },
      },
    ]);

    expect(await detectDialogflowIntent(fakeConversation(), 'en', 'your job at Globex?')).toStrictEqual({
      intent: { displayName: 'question.company_experience', isFallback: false },
      parameters: { company: { stringValue: 'globex' } },
    });
  });

  it('should give null parameters when Dialogflow found none', async () => {
    google.detectIntent.mockResolvedValue([{ queryResult: { intent: { displayName: 'welcome' } } }]);

    expect(await detectDialogflowIntent(fakeConversation(), 'en', 'hi')).toStrictEqual({
      intent: { displayName: 'welcome' },
      parameters: null,
    });
  });

  it('should fail when Dialogflow answers without an intent', async () => {
    google.detectIntent.mockResolvedValue([{ queryResult: {} }]);

    await expect(detectDialogflowIntent(fakeConversation(), 'en', 'hi')).rejects.toThrow(
      'Dialogflow answered without an intent',
    );
  });

  it('should fail without asking for the intent when the credentials cannot be read', async () => {
    google.initialize.mockRejectedValue(new Error('Unable to read the credential file'));

    await expect(detectDialogflowIntent(fakeConversation(), 'en', 'hi')).rejects.toThrow(
      'Unable to read the credential file',
    );
    expect(google.detectIntent).not.toHaveBeenCalled();
  });

  it('should fail when Dialogflow does not answer within DIALOGFLOW_TIMEOUT', async () => {
    vi.useFakeTimers();
    vi.mocked(getSetting).mockResolvedValue(2000);
    google.detectIntent.mockReturnValue(new Promise(() => undefined));

    const failure = detectDialogflowIntent(fakeConversation(), 'en', 'hi').catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(2000);

    expect(await failure).toBeInstanceOf(TimeoutError);
  });
});

describe('getEntityValue', () => {
  it.each([
    ['one value', { language: { stringValue: 'French' } }],
    [
      'the first value of a list',
      { language: { listValue: { values: [{ stringValue: 'French' }, { stringValue: 'English' }] } } },
    ],
  ])('should read %s', (_case, parameters) => {
    expect(getEntityValue(parameters, 'language')).toBe('French');
  });

  it('should read the first name that has a value when the parameter has several names', () => {
    const parameters = { company: { stringValue: '' }, school: { stringValue: 'initech_school' } };

    expect(getEntityValue(parameters, ['company', 'school'])).toBe('initech_school');
  });

  it.each([
    ['empty', { language: { stringValue: '' } }],
    ['absent', {}],
    ['absent, like all the others', null],
  ])('should give nothing when the parameter is %s', (_case, parameters) => {
    expect(getEntityValue(parameters, 'language')).toBeUndefined();
  });
});

describe('detectLanguageLocally', () => {
  it.each([
    ['Bonjour, je voudrais connaître les compétences de ce développeur', 'fr'],
    ['Hello, I would like to know what this developer can do', 'en'],
  ])('should give the language of "%s"', (text, language) => {
    expect(detectLanguageLocally(text)).toBe(language);
  });

  it.each([
    ['looks a little like Portuguese', 'React Node TypeScript'],
    ['looks like no language', 'zzz'],
  ])('should give null when the text %s', (_case, text) => {
    expect(detectLanguageLocally(text)).toBeNull();
  });
});

describe('detectLanguageWithGoogle', () => {
  it('should give the language that Google finds', async () => {
    google.detect.mockResolvedValue([{ language: 'de' }]);

    expect(await detectLanguageWithGoogle('Was macht Robin?')).toBe('de');
  });

  it('should send only the words that hold the first DETECT_LANGUAGE_MAX_CHAR characters, since Google bills each one', async () => {
    vi.mocked(getSetting).mockResolvedValue(12);
    google.detect.mockResolvedValue([{ language: 'de' }]);

    await detectLanguageWithGoogle('Was macht Robin am Wochenende?');

    expect(google.detect).toHaveBeenCalledExactlyOnceWith('Was macht Robin');
  });

  it('should give null when Google finds no language', async () => {
    google.detect.mockResolvedValue([undefined]);

    expect(await detectLanguageWithGoogle('zzz')).toBeNull();
  });
});
