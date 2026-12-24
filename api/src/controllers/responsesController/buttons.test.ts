import { beforeAll, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../infra/i18n.ts';
import { findButtonKey, findButtonKeysOfQuestion, selectRandomButtons, translateButton } from './buttons.ts';

vi.mock('#resources/constants/buttons.ts', () => ({
  BUTTONS: {
    DEGREE: { payload: 'degree', text: 'degree' },
    HOBBIES: { payload: 'hobbies', text: 'hobbies' },
    PDF_CV: { payload: 'pdf_cv', text: 'give_pdf' },
    SKILLS: { payload: 'skills', text: 'skills' },
  },
}));

beforeAll(initI18n);

describe('findButtonKey', () => {
  it('should find the button that sends the payload', () => {
    expect(findButtonKey('pdf_cv')).toBe('PDF_CV');
  });

  it.each(['a_removed_button', undefined])('should find nothing for the payload %s', (payload) => {
    expect(findButtonKey(payload)).toBeUndefined();
  });
});

describe('findButtonKeysOfQuestion', () => {
  it.each([
    ['Q_PAPER_CV', ['PDF_CV']],
    ['Q_WHO_ARE_YOU', []],
    ['Q_NOT_A_QUESTION', []],
    [undefined, []],
  ])('should give the buttons that ask %s', (questionId, expected) => {
    expect(findButtonKeysOfQuestion(questionId)).toStrictEqual(expected);
  });
});

describe('selectRandomButtons', () => {
  it('should pick as many buttons as asked', () => {
    expect(selectRandomButtons(3, {})).toHaveLength(3);
  });

  it('should pick every button once when it has to pick them all', () => {
    const payloads = selectRandomButtons(4, {}).map(({ payload }) => payload);

    expect(payloads.toSorted()).toStrictEqual(['degree', 'hobbies', 'pdf_cv', 'skills']);
  });

  it('should pick fewer buttons rather than a forbidden one', () => {
    const payloads = selectRandomButtons(4, { forbiddenKeys: ['DEGREE', 'HOBBIES'] }).map(({ payload }) => payload);

    expect(payloads.toSorted()).toStrictEqual(['pdf_cv', 'skills']);
  });

  it.each([
    { count: 2, expected: ['pdf_cv', 'skills'] },
    { count: 3, expected: ['hobbies', 'pdf_cv', 'skills'] },
    { count: 4, expected: ['degree', 'hobbies', 'pdf_cv', 'skills'] },
  ])(
    'should pick an unrecommended button, then one to avoid, only when it needs them to pick $count',
    ({ count, expected }) => {
      const buttons = selectRandomButtons(count, { avoidKeys: ['DEGREE'], unrecommendedKeys: ['HOBBIES'] });

      expect(buttons.map(({ payload }) => payload).toSorted()).toStrictEqual(expected);
    },
  );

  it('should avoid a button that is also unrecommended', () => {
    const buttons = selectRandomButtons(3, { avoidKeys: ['DEGREE'], unrecommendedKeys: ['DEGREE', 'HOBBIES'] });

    expect(buttons.map(({ payload }) => payload).toSorted()).toStrictEqual(['hobbies', 'pdf_cv', 'skills']);
  });

  it('should not pick a button twice when it is both unrecommended and to avoid', () => {
    expect(selectRandomButtons(5, { avoidKeys: ['DEGREE'], unrecommendedKeys: ['DEGREE'] })).toHaveLength(4);
  });
});

describe('translateButton', () => {
  it('should give a button its text in both languages', () => {
    expect(translateButton({ payload: 'pdf_cv', text: 'give_pdf' })).toStrictEqual({
      payload: 'pdf_cv',
      text: { en: 'PDF resume', fr: 'CV PDF' },
    });
  });
});
