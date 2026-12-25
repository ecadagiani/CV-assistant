import type { InputType } from '@cv-assistant/contract/constants.ts';

import { Types } from 'mongoose';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeConversation, fakeMessage, textMessage } from '../../../test/helpers/chatFakes.ts';
import { selectRandomButtons } from '../../controllers/responsesController/buttons.ts';
import { initI18n } from '../../infra/i18n.ts';
import { chooseButtons, setButtons } from './setButtons.ts';

vi.mock('../../controllers/responsesController/buttons.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  selectRandomButtons: vi.fn(() => [{ payload: 'hobbies', text: 'hobbies' }]),
}));

beforeAll(initI18n);

describe('chooseButtons', () => {
  it('should propose the summary, the PDF resume and the menu when the page opens', () => {
    const message = fakeMessage({ isInitiate: true, responseId: 'R_FIRST_WELCOME' });

    expect(chooseButtons(message, [])).toMatchObject([
      { payload: 'summary' },
      { payload: 'pdf_cv' },
      { payload: 'all_possibilities' },
    ]);
  });

  it.each([
    ['the contact form', fakeMessage({ input: { data: {}, type: 'CONTACT_SIMPLE' } })],
    // no other form exists yet
    ['any other form', fakeMessage({ input: { data: {}, type: 'NEWSLETTER' as InputType } })],
    ['a new start', fakeMessage({ questionId: 'Q_RESTART' })],
  ])('should propose nothing under %s', (_case, message) => {
    expect(chooseButtons(message, [])).toStrictEqual([]);
  });

  it('should propose random buttons, in both languages, under a prepared answer', () => {
    const message = fakeMessage({ questionId: 'Q_SKILLS', responseId: 'R_SKILLS' });

    expect(chooseButtons(message, [])).toStrictEqual([{ payload: 'hobbies', text: { en: 'Hobbies', fr: 'Loisirs' } }]);
  });

  it('should propose buttons when the message has an input without type, as Mongoose gives it', () => {
    const message = fakeMessage({ input: {}, questionId: 'Q_SKILLS', responseId: 'R_SKILLS' });

    expect(chooseButtons(message, [])).toMatchObject([{ payload: 'hobbies' }]);
  });

  it('should not propose the question just asked, and avoid those already asked or proposed', () => {
    const message = fakeMessage({ questionId: 'Q_SKILLS', responseId: 'R_SKILLS' });
    const previousMessages = [
      fakeMessage({ buttons: [{ payload: 'pricing' }, { payload: 'a_removed_button' }], questionId: 'Q_DEGREE' }),
      fakeMessage({ buttons: [{ payload: 'rewards' }], questionId: 'Q_UNKNOWN' }),
    ];

    chooseButtons(message, previousMessages);

    expect(selectRandomButtons).toHaveBeenCalledExactlyOnceWith(3, {
      avoidKeys: ['DEGREE'],
      forbiddenKeys: ['SKILLS'],
      unrecommendedKeys: ['PRICING', 'REWARDS'],
    });
  });
});

describe('chooseButtons, under an answer of the LLM', () => {
  it('should propose contact, then the replies that the LLM suggests', () => {
    const message = textMessage('question', {
      responseId: 'R_LLM',
      toolCalls: [
        { input: { replies: [{ text: 'Où a-t-il étudié ?' }, { button: 'PDF_CV' }] }, name: 'suggest_replies' },
      ],
    });

    expect(chooseButtons(message, [])).toStrictEqual([
      { payload: 'contact_simple', text: { en: 'Contact', fr: 'Contact' } },
      { text: { en: 'Où a-t-il étudié ?', fr: 'Où a-t-il étudié ?' } },
      { payload: 'pdf_cv', text: { en: 'PDF resume', fr: 'CV PDF' } },
    ]);
  });

  it.each([
    ['a button that does not exist', { button: 'FREE_MONEY' }],
    ['the question just asked', { button: 'SKILLS' }],
    ['the text of the contact button', { text: 'CONTACT' }],
    ['the text of the other reply', { text: 'cv pdf' }],
  ])('should propose the menu when the LLM suggests %s', (_case, reply) => {
    const message = textMessage('question', {
      questionId: 'Q_SKILLS',
      responseId: 'R_LLM',
      toolCalls: [{ input: { replies: [{ button: 'PDF_CV' }, reply] }, name: 'suggest_replies' }],
    });

    expect(chooseButtons(message, [])).toMatchObject([
      { payload: 'contact_simple' },
      { payload: 'pdf_cv' },
      { payload: 'all_possibilities' },
    ]);
  });

  it.each(['R_LLM', 'R_LLM_QUOTA'])(
    'should propose contact, the menu and a random button when %s comes without suggestion',
    (responseId) => {
      expect(chooseButtons(textMessage('question', { responseId }), [])).toMatchObject([
        { payload: 'contact_simple' },
        { payload: 'all_possibilities' },
        { payload: 'hobbies' },
      ]);
    },
  );

  it('should not pick at random the buttons that it always proposes, nor the question just asked', () => {
    const message = textMessage('question', { questionId: 'Q_SKILLS', responseId: 'R_LLM' });

    chooseButtons(message, [fakeMessage({ questionId: 'Q_DEGREE' })]);

    expect(selectRandomButtons).toHaveBeenCalledExactlyOnceWith(1, {
      avoidKeys: ['DEGREE'],
      forbiddenKeys: ['SKILLS', 'CONTACT_SIMPLE', 'ALL_POSSIBILITIES'],
      unrecommendedKeys: [],
    });
  });
});

describe('setButtons', () => {
  it('should show the last buttons again when the page is opened again', async () => {
    const message = fakeMessage({ isInitiate: true, responseId: 'R_EMPTY' });
    const previousMessage = fakeMessage({
      _id: new Types.ObjectId('0000000000000000000000e2'),
      buttons: [{ payload: 'a_removed_button', text: { en: 'Joke', fr: 'Blague' } }],
    });
    const conversation = fakeConversation({ messages: [previousMessage, message] });

    await setButtons(fakeContext({ conversation, message }), vi.fn());

    expect(message.buttons).toStrictEqual([{ payload: 'a_removed_button', text: { en: 'Joke', fr: 'Blague' } }]);
  });
});
