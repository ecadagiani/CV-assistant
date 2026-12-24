/** The buttons shown under an answer: each one sends a prepared question. */
import i18next from 'i18next';
import _ from 'lodash';

import { BUTTONS } from '#resources/constants/buttons.ts';
import { QUESTION_ID_MAP } from '#resources/constants/questionId.ts';

import type { StoredButton } from '../../models/message/index.ts';
import type { ButtonData } from '../../resourceShapes.ts';

export const buttonsByKey: Record<string, ButtonData> = BUTTONS;

export function findButtonKey(payload: string | undefined): string | undefined {
  return Object.keys(buttonsByKey).find((key) => buttonsByKey[key]?.payload === payload);
}

/** The keys of the buttons that ask this question. */
export function findButtonKeysOfQuestion(questionId: string | undefined): string[] {
  const payloads = questionId === undefined ? [] : (QUESTION_ID_MAP[questionId]?.payloads ?? []);
  return _.compact(payloads.map(findButtonKey));
}

export type SelectionRules = {
  /** Picked last, when nothing else is left. */
  avoidKeys?: string[];
  /** Never picked. */
  forbiddenKeys?: string[];
  /** Picked after the others, before those to avoid. */
  unrecommendedKeys?: string[];
};

/** Picks buttons at random, in a random order. */
export function selectRandomButtons(
  count: number,
  { avoidKeys = [], forbiddenKeys = [], unrecommendedKeys = [] }: SelectionRules,
): ButtonData[] {
  const allowed = _.difference(Object.keys(buttonsByKey), forbiddenKeys);
  const avoided = _.intersection(allowed, avoidKeys);
  const unrecommended = _.difference(_.intersection(allowed, unrecommendedKeys), avoided);
  const fresh = _.difference(allowed, avoided, unrecommended);
  const byPreference = [..._.shuffle(fresh), ..._.shuffle(unrecommended), ..._.shuffle(avoided)];
  return _.shuffle(byPreference.slice(0, count)).flatMap((key) => buttonsByKey[key] ?? []);
}

/** Gives a button its text in both languages: the resources only hold its translation key. */
export function translateButton({ payload, text }: ButtonData): StoredButton {
  const key = `button:${text}`;
  return { payload, text: { en: i18next.t(key, { lng: 'en' }), fr: i18next.t(key, { lng: 'fr' }) } };
}
