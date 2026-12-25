import { describe, expect, it, vi } from 'vitest';

import { fakeMessage, textMessage } from '../../../test/helpers/chatFakes.ts';
import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { getSettings } from '../settingController/index.ts';
import { getHistory } from './history.ts';

const CLIMBING = textMessage('Hobbies?', {
  responseId: 'R_HOBBIES',
  responses: [{ content: 'Robin climbs every weekend.', type: 'TEXT_RESPONSE' }],
});

describe('getHistory, for the exchanges it keeps', () => {
  it('should keep the last ones, oldest first, when there are more than LLM_PREVIOUS_MESSAGES_MAX', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_PREVIOUS_MESSAGES_MAX: 2 });
    const messages = [
      textMessage('Q1', { responseId: 'R_HOBBIES', responses: [{ content: 'A1', type: 'TEXT_RESPONSE' }] }),
      textMessage('Q2', { responseId: 'R_HOBBIES', responses: [{ content: 'A2', type: 'TEXT_RESPONSE' }] }),
      textMessage('Q3', { responseId: 'R_HOBBIES', responses: [{ content: 'A3', type: 'TEXT_RESPONSE' }] }),
    ];

    const history = await getHistory(messages, 'en');

    expect(history).toStrictEqual([
      { assistant: 'A2', user: 'Q2' },
      { assistant: 'A3', user: 'Q3' },
    ]);
  });

  it('should be empty when the conversation starts', async () => {
    expect(await getHistory([], 'en')).toStrictEqual([]);
  });

  it.each(['R_ERROR', 'R_FALLBACK', 'R_LLM_QUOTA', 'R_LLM_TIMEOUT'])(
    'should leave out a question when it got %s, which answers nothing',
    async (responseId) => {
      const message = textMessage('Why?', { responseId, responses: [{ content: 'Sorry.', type: 'TEXT_RESPONSE' }] });

      expect(await getHistory([message], 'en')).toStrictEqual([]);
    },
  );

  it.each(['R_NOT_SUPPORTED_LANGUAGE', 'R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID'])(
    'should keep a question when it got %s, which says what became of it',
    async (responseId) => {
      const message = textMessage('Warum?', { responseId, responses: [{ content: 'Sorry.', type: 'TEXT_RESPONSE' }] });

      expect(await getHistory([message], 'en')).toStrictEqual([{ assistant: 'Sorry.', user: 'Warum?' }]);
    },
  );

  it('should keep the error when a contact message could not be sent', async () => {
    const message = fakeMessage({
      responseId: 'R_ERROR',
      responses: [{ content: 'An error occurred.', type: 'TEXT_RESPONSE' }],
      userMessage: { content: { body: 'Hello Robin' }, type: 'CONTACT_SIMPLE_SEND' },
    });

    expect(await getHistory([message], 'en')).toStrictEqual([
      { assistant: 'An error occurred.', user: '--send_mail--\n<body>Hello Robin</body>' },
    ]);
  });

  it.each([
    ['the answer is an image', { responses: [{ content: {}, type: 'IMAGE' as const }] }],
    ['the user message has an unknown type', { userMessage: { content: {}, type: 'OTHER' as never } }],
    ['the user message was not stored', { userMessage: undefined }],
  ])('should take an older exchange instead when %s', async (_case, unreadable) => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_PREVIOUS_MESSAGES_MAX: 1 });
    const message = textMessage('A joke?', {
      responseId: 'R_JOKE',
      responses: [{ content: 'A joke.', type: 'TEXT_RESPONSE' }],
      ...unreadable,
    });

    const history = await getHistory([CLIMBING, message], 'en');

    expect(history).toStrictEqual([{ assistant: 'Robin climbs every weekend.', user: 'Hobbies?' }]);
  });
});

describe('getHistory, for what the visitor did', () => {
  it.each([
    ['INITIATE', {}, '--open_conversation--'],
    ['CONTACT_SIMPLE_CANCEL', {}, '--cancel_send_mail--'],
    ['CONTACT_SIMPLE_SEND', { body: 'Hello Robin' }, '--send_mail--\n<body>Hello Robin</body>'],
  ] as const)('should describe %s with a marker', async (type, content, user) => {
    const message = fakeMessage({
      responseId: 'R_HOBBIES',
      responses: [{ content: 'Done.', type: 'TEXT_RESPONSE' }],
      userMessage: { content, type },
    });

    expect(await getHistory([message], 'en')).toStrictEqual([{ assistant: 'Done.', user }]);
  });

  it('should cut a contact message when it is longer than USER_TEXT_MAX_LENGTH', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, USER_TEXT_MAX_LENGTH: 8 });
    const message = fakeMessage({
      responseId: 'R_SEND_CONTACT_SIMPLE',
      responses: [{ content: 'Sent.', type: 'TEXT_RESPONSE' }],
      userMessage: { content: { body: 'Hello Robin, shall we climb?' }, type: 'CONTACT_SIMPLE_SEND' },
    });

    const history = await getHistory([message], 'en');

    expect(history).toStrictEqual([{ assistant: 'Sent.', user: '--send_mail--\n<body>Hello Robin,...</body>' }]);
  });

  it('should give an empty text when the user message was stored without content', async () => {
    const message = fakeMessage({
      responseId: 'R_HOBBIES',
      responses: [{ content: 'Robin climbs.', type: 'TEXT_RESPONSE' }],
      userMessage: { type: 'DEFAULT' },
    });

    expect(await getHistory([message], 'en')).toStrictEqual([{ assistant: 'Robin climbs.', user: '' }]);
  });
});

describe('getHistory, for what the site answered', () => {
  it('should give one line per response, with an event as a tag', async () => {
    const message = textMessage('Acme?', {
      responseId: 'R_COMPANY_EXPERIENCE-acme_robotics',
      responses: [
        { content: 'Here it is.', type: 'TEXT_RESPONSE' },
        { content: { text: 'Robots for all.', title: 'Acme' }, type: 'EVENT' },
      ],
    });

    expect(await getHistory([message], 'en')).toStrictEqual([
      { assistant: 'Here it is.\n<event(Acme)>Robots for all.</event>', user: 'Acme?' },
    ]);
  });

  it.each([
    ['the text of this language', 'fr', 'Bonjour'],
    ['an empty text without this language', 'es', ''],
  ])('should give %s when the answer is stored in both', async (_case, language, assistant) => {
    const message = textMessage('Hi', {
      responseId: 'R_FIRST_WELCOME',
      responses: [{ content: { en: 'Hello', fr: 'Bonjour' }, type: 'TEXT_RESPONSE' }],
    });

    expect(await getHistory([message], language)).toStrictEqual([{ assistant, user: 'Hi' }]);
  });

  it('should give the text of the LLM, then a marker for each layout that it displayed', async () => {
    const message = textMessage('Awards?', {
      responseId: 'R_LLM',
      responses: [
        { content: { text: 'Two awards.' }, type: 'LLM_RESPONSE' },
        { content: { events: [], params: {} }, type: 'TIMELINE' },
        { content: [], type: 'SKILLS' },
      ],
      toolCalls: [
        { input: { categories: ['reward'] }, name: 'show_timeline' },
        { input: { replies: [{ button: 'PDF_CV' }] }, name: 'suggest_replies' },
        { input: {}, name: 'show_skills' },
      ],
    });

    expect(await getHistory([message], 'en')).toStrictEqual([
      { assistant: 'Two awards.\n<timeline(reward)/>\n<skills_tree/>', user: 'Awards?' },
    ]);
  });

  it.each([
    ['R_SKILLS', '<skills_tree/>'],
    ['R_TIMELINE', '<timeline_all/>'],
    ['R_EXPERIENCES', '<timeline(company)/>'],
    ['R_DEGREE', '<timeline(school)/>'],
    ['R_REWARDS', '<timeline(reward)/>'],
    ['R_EXPERIENCE_FREELANCE', '<timeline(freelance)/>'],
    ['R_ACHIEVEMENTS', '<timeline(company, project)/>'],
    ['R_PORTFOLIO', '<timeline(project, company, reward)/>'],
    ['R_PDF_VERSION', '<cv_pdf/>'],
    ['R_PRIVACY_POLICY', '<privacy_policy/>'],
    ['R_TERM_OF_USE', '<term_of_use/>'],
    ['R_LOOKS_LIKE', '<photo/>'], // no longer an answer, but old conversations hold it
  ])('should replace the prepared answer %s with %s', async (responseId, assistant) => {
    const message = textMessage('Show me', { responseId, responses: [{ content: {}, type: 'TIMELINE' }] });

    expect(await getHistory([message], 'en')).toStrictEqual([{ assistant, user: 'Show me' }]);
  });
});

describe('getHistory, for the length of the answers', () => {
  it.each([
    ['TEXT_RESPONSE', 'Robin climbs every weekend.', 'Robin climbs...'],
    ['LLM_RESPONSE', { text: 'Robin climbs every weekend.' }, 'Robin climbs...'],
    ['EVENT', { text: 'Robin climbs every weekend.', title: 'Acme' }, '<event(Acme)>Robin climbs...</event>'],
    ['TEXT_WITH_IMAGE', { text: 'Robin climbs every weekend.' }, 'Robin climbs...'], // only in old conversations
  ] as const)(
    'should cut a %s when it is longer than LLM_PREVIOUS_MESSAGE_MAX_LENGTH',
    async (type, content, assistant) => {
      vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_PREVIOUS_MESSAGE_MAX_LENGTH: 10 });
      const message = textMessage('Hobbies?', { responseId: 'R_LLM', responses: [{ content, type }] });

      expect(await getHistory([message], 'en')).toStrictEqual([{ assistant, user: 'Hobbies?' }]);
    },
  );

  it.each([
    [5, ['Robin climbs every weekend.', 'Robin climbs every weekend.', 'Robin climbs every weekend.']],
    [4, ['Robin climbs...', 'Robin climbs every weekend.', 'Robin climbs every weekend.']],
    [3, ['Robin climbs...', 'Robin climbs...', 'Robin climbs every weekend.']],
    [1, ['Robin climbs...']],
  ])('should shorten the 2 oldest places when there is room for %i exchanges', async (max, answers) => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH: 10,
      LLM_PREVIOUS_MESSAGES_MAX: max,
      LLM_PREVIOUS_MESSAGES_SUMMARIZED: 2,
    });

    const history = await getHistory([CLIMBING, CLIMBING, CLIMBING], 'en');

    expect(history.map(({ assistant }) => assistant)).toStrictEqual(answers);
  });

  it('should leave only the title of an event when its place is shortened', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_PREVIOUS_MESSAGES_MAX: 1,
      LLM_PREVIOUS_MESSAGES_SUMMARIZED: 1,
    });
    const message = textMessage('Acme?', {
      responseId: 'R_COMPANY_EXPERIENCE-acme_robotics',
      responses: [{ content: { text: 'Robots for all.', title: 'Acme' }, type: 'EVENT' }],
    });

    expect(await getHistory([message], 'en')).toStrictEqual([{ assistant: '<event(Acme)/>', user: 'Acme?' }]);
  });
});
