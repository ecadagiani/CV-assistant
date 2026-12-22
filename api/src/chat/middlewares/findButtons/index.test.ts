import { beforeAll, describe, expect, it } from 'vitest';

import { BUTTONS } from '#resources/constants/buttons.ts';
import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { FakeMessage } from '../../../../test/helpers/chatFakes.ts';

import {
  fakeConversation,
  fakeMessage,
  payloadMessage,
  runMiddleware,
  textMessage,
} from '../../../../test/helpers/chatFakes.ts';
import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import initI18n from '../../../infra/i18n/index.ts';
import findButtonsMiddleware, {
  getButtonsIdFromPayload,
  getButtonsIdFromQuestionId,
  selectRandomButtons,
} from './index.ts';

type Button = {
  payload: string;
  text: unknown;
};

const ALL_KEYS = Object.keys(BUTTONS);

type SelectOptions = {
  avoidKeys?: string[];
  forbiddenKeys?: string[];
  unrecommendedKeys?: string[];
};
// the JSDoc defaults type the options as never[]
const selectButtons = selectRandomButtons as (count: number, options: SelectOptions) => Button[];
const REPEAT = 30; // selectRandomButtons shuffles: check the rules on several draws

beforeAll(async () => {
  await initI18n();
});

async function buttonsOf(message: FakeMessage, conversation = fakeConversation()): Promise<Button[]> {
  await runMiddleware(findButtonsMiddleware, message, { conversation });
  return message.buttons as Button[];
}

function payloadsOf(buttons: Button[]): string[] {
  return buttons.map((button) => button.payload);
}

function keysOf(buttons: { payload: string }[]): unknown[] {
  return buttons.map((button) => getButtonsIdFromPayload(button.payload));
}

describe('button lookups', () => {
  it('maps a question to the keys of its buttons', () => {
    expect(getButtonsIdFromQuestionId(QUESTION_ID.Q_SKILLS)).toStrictEqual(['SKILLS']);
    expect(getButtonsIdFromQuestionId(QUESTION_ID.Q_WHO_ARE_YOU)).toStrictEqual([]);
    expect(getButtonsIdFromQuestionId('Q_NOT_A_QUESTION')).toStrictEqual([]);
  });

  it('maps a payload to the key of its button', () => {
    expect(getButtonsIdFromPayload(PAYLOADS.PDF_CV)).toBe('PDF_CV');
    expect(getButtonsIdFromPayload('not_a_payload')).toBeUndefined();
  });
});

describe('selectRandomButtons', () => {
  it('returns the requested number of distinct buttons, never a forbidden one', () => {
    for (let draw = 0; draw < REPEAT; draw += 1) {
      const keys = keysOf(selectButtons(3, { forbiddenKeys: ['SUMMARY', 'SKILLS'] }));

      expect(new Set(keys).size).toBe(3);
      expect(keys).not.toContain('SUMMARY');
      expect(keys).not.toContain('SKILLS');
    }
  });

  it('leaves out the avoided and unrecommended buttons while enough others remain', () => {
    const avoidKeys = ALL_KEYS.slice(0, 5);
    const unrecommendedKeys = ALL_KEYS.slice(5, 10);
    for (let draw = 0; draw < REPEAT; draw += 1) {
      const keys = keysOf(selectButtons(3, { avoidKeys, unrecommendedKeys }));

      expect(keys.every((key) => ALL_KEYS.slice(10).includes(key as string))).toBe(true);
    }
  });

  it('brings back the unrecommended buttons before the avoided ones when too few remain', () => {
    const avoidKeys = ALL_KEYS.slice(0, 7);
    const unrecommendedKeys = ALL_KEYS.slice(7, -1); // 1 button left: 2 must come back
    for (let draw = 0; draw < REPEAT; draw += 1) {
      const keys = keysOf(selectButtons(3, { avoidKeys, unrecommendedKeys }));

      expect(keys).toHaveLength(3);
      expect(keys.some((key) => avoidKeys.includes(key as string))).toBe(false);
      expect(keys.filter((key) => unrecommendedKeys.includes(key as string))).toHaveLength(2);
    }
  });

  it('returns fewer buttons when the forbidden ones leave too few', () => {
    expect(selectButtons(3, { forbiddenKeys: ALL_KEYS.slice(1) })).toStrictEqual([BUTTONS.SUMMARY]); // SUMMARY is the first key
  });
});

describe('findButtons middleware', () => {
  it('sends the three welcome buttons, translated, when a new visitor opens the chat', async () => {
    const buttons = await buttonsOf(fakeMessage({ isInitiate: true, isNewUser: true }));

    expect(buttons).toStrictEqual([
      { payload: PAYLOADS.SUMMARY, text: { en: 'Summary', fr: 'Résumé' } },
      { payload: PAYLOADS.PDF_CV, text: { en: 'PDF resume', fr: 'CV PDF' } },
      { payload: PAYLOADS.ALL_POSSIBILITIES, text: { en: 'What can I ask?', fr: 'Que puis-je demander ?' } },
    ]);
  });

  it('sends the buttons of the last answer again when a known visitor reloads the page', async () => {
    // the payload of a removed button: a stored conversation still holds it
    const previous = [{ payload: 'joke', text: { en: 'Joke', fr: 'Blague' } }];
    const conversation = fakeConversation();
    conversation.findLastMessageNotEmpty.mockResolvedValueOnce({ buttons: previous });

    expect(await buttonsOf(fakeMessage({ _id: 'current', isInitiate: true }), conversation)).toStrictEqual(previous);
    expect(conversation.findLastMessageNotEmpty).toHaveBeenCalledWith('current');
  });

  it.each([
    ['the contact button', payloadMessage(PAYLOADS.CONTACT_SIMPLE)],
    ['the contact intent', textMessage('contact', { intent: { displayName: INTENTS.Q_CONTACT_SIMPLE } })],
    ['the restart question', textMessage('restart', { questionId: QUESTION_ID.Q_RESTART })],
    [
      'a contact form error',
      fakeMessage({
        error: { name: ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR },
        userMessage: { content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
      }),
    ],
  ])('sends no button after %s', async (_label, message) => {
    expect(await buttonsOf(message)).toStrictEqual([]);
  });

  it('never repeats the buttons of the current question, and avoids those of the previous questions', async () => {
    const conversation = fakeConversation({
      messages: [{ buttons: [], questionId: QUESTION_ID.Q_HOBBIES }],
    });
    for (let draw = 0; draw < REPEAT; draw += 1) {
      const payloads = payloadsOf(
        await buttonsOf(payloadMessage(PAYLOADS.SKILLS, { questionId: QUESTION_ID.Q_SKILLS }), conversation),
      );

      expect(payloads).toHaveLength(3);
      expect(payloads).not.toContain(PAYLOADS.SKILLS);
      expect(payloads).not.toContain(PAYLOADS.HOBBIES);
    }
  });

  it.each([RESPONSE_ID.R_LLM, RESPONSE_ID.R_LLM_QUOTA])(
    'starts the buttons of the answer %s with contact and all possibilities',
    async (responseId) => {
      for (let draw = 0; draw < REPEAT; draw += 1) {
        const payloads = payloadsOf(await buttonsOf(textMessage('question', { responseId })));

        expect(payloads).toHaveLength(3);
        expect(payloads.slice(0, 2)).toStrictEqual([PAYLOADS.CONTACT_SIMPLE, PAYLOADS.ALL_POSSIBILITIES]);
        expect([PAYLOADS.CONTACT_SIMPLE, PAYLOADS.ALL_POSSIBILITIES]).not.toContain(payloads[2]);
      }
    },
  );
});

describe('findButtons middleware, with the replies of the LLM', () => {
  const ALL_POSSIBILITIES = {
    payload: PAYLOADS.ALL_POSSIBILITIES,
    text: { en: 'What can I ask?', fr: 'Que puis-je demander ?' },
  };
  const CONTACT = { payload: PAYLOADS.CONTACT_SIMPLE, text: { en: 'Contact', fr: 'Contact' } };

  /** The buttons of an answer of the LLM that proposes these replies. */
  function buttonsWith(replies: unknown[], fields: Record<string, unknown> = {}): Promise<Button[]> {
    const toolCalls = [{ input: { replies }, name: 'suggest_replies' }];
    return buttonsOf(textMessage('question', { responseId: RESPONSE_ID.R_LLM, toolCalls, ...fields }));
  }

  it('shows contact, then the two replies: a question without payload, a button with its own', async () => {
    expect(await buttonsWith([{ text: 'Où a-t-il étudié ?' }, { button: 'PDF_CV' }])).toStrictEqual([
      CONTACT,
      { text: { en: 'Où a-t-il étudié ?', fr: 'Où a-t-il étudié ?' } },
      { payload: PAYLOADS.PDF_CV, text: { en: 'PDF resume', fr: 'CV PDF' } },
    ]);
  });

  it.each([
    ['an invented key', [{ button: 'FREE_MONEY' }, { button: 'PDF_CV' }], {}],
    [
      'a button of the current question',
      [{ button: 'SKILLS' }, { button: 'PDF_CV' }],
      { questionId: QUESTION_ID.Q_SKILLS },
    ],
    ['the text of the contact button', [{ text: 'CONTACT' }, { button: 'PDF_CV' }], {}],
    ['the text of the other reply', [{ button: 'PDF_CV' }, { text: 'cv pdf' }], {}],
  ])('puts the menu in place of %s', async (_case, replies, fields) => {
    expect(await buttonsWith(replies, fields)).toStrictEqual([
      CONTACT,
      { payload: PAYLOADS.PDF_CV, text: { en: 'PDF resume', fr: 'CV PDF' } },
      ALL_POSSIBILITIES,
    ]);
  });

  it('always shows three different buttons, and only payloads of the resources', async () => {
    for (let draw = 0; draw < REPEAT; draw += 1) {
      const buttons = await buttonsWith([{ button: 'ALL_POSSIBILITIES' }, { button: 'ALL_POSSIBILITIES' }]);

      expect(buttons).toHaveLength(3);
      expect(buttons.slice(0, 2)).toStrictEqual([CONTACT, ALL_POSSIBILITIES]);
      expect(ALL_KEYS).toContain(getButtonsIdFromPayload(buttons[2]?.payload));
    }
  });

  it('shows no button under the contact form that the LLM opened', async () => {
    const toolCalls = [{ input: {}, name: 'show_contact_form' }];

    expect(await buttonsOf(textMessage('question', { responseId: RESPONSE_ID.R_LLM, toolCalls }))).toStrictEqual([]);
  });
});
