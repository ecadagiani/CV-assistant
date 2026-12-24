/** What the page says to the head, computed from what goes on in it. */
import type { Language } from '@cv-assistant/contract/constants.ts';
import type { PageActivity, Point, Rect, Speech } from 'src/headEngine/types';
import type { AnswerMessage, Exchange } from 'src/store/exchanges';

import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';
import { isAsked } from 'src/store/exchanges';
import { localize } from 'src/utils/localize';

type Situation = {
  /** The connection is lost, or the conversation did not open. */
  isOffline: boolean;
  /** The visitor reads a layout, a text far above the last answer, or a dialog. */
  isReading: boolean;
  /** The conversation is shown to someone who cannot write in it. */
  isReadOnly: boolean;
  isTyping: boolean;
  /** The visitor has asked something, and the page waits for the answer or for the rest of it. */
  isWaiting: boolean;
};

/** What the head does. Several of these things can be true at once: the first one in this order wins. */
export function pageActivity({ isOffline, isReading, isReadOnly, isTyping, isWaiting }: Situation): PageActivity {
  if (isOffline) return 'off';
  if (isWaiting && !isReadOnly) return 'thinking';
  if (isTyping && !isReadOnly) return 'listening';
  return isReading ? 'reading' : 'idle';
}

/** Where a link leads, in Markdown: the page does not show it. */
const LINK_TARGETS = /(?<=\])(?:\([^)]*\)|\{[^}]*\})/g;

/** The text of an answer, empty when it has none to say. */
function textOf(answer: AnswerMessage, language: Language): string {
  switch (answer.type) {
    case RESPONSE_TYPE.EVENT:
    case RESPONSE_TYPE.FILE:
    case RESPONSE_TYPE.IMAGE:
    case RESPONSE_TYPE.SKILLS:
    case RESPONSE_TYPE.TIMELINE:
    case UNREADABLE:
      return '';
    case RESPONSE_TYPE.LLM_RESPONSE:
    case RESPONSE_TYPE.TEXT_WITH_IMAGE:
      return localize(answer.content.text, language);
    case RESPONSE_TYPE.TEXT_RESPONSE:
      return localize(answer.content, language);
  }
}

/**
 * What the head says: the last text of the answer, unless it was already there when the page opened. Until the answer is
 * whole, only the text that the LLM writes: any other one can be a word to make the visitor wait.
 */
export function speechOf(
  exchange: Exchange | undefined,
  { isWhole, language }: { isWhole: boolean; language: Language },
): null | Speech {
  const answer = exchange?.answers.findLast(
    (one) => !one.isPast && (isWhole || one.type === RESPONSE_TYPE.LLM_RESPONSE) && textOf(one, language).trim() !== '',
  );
  if (!exchange || !answer) return null;
  const text = textOf(answer, language).replaceAll(LINK_TARGETS, '');
  return { id: answer.id, isGreeting: !isAsked(exchange), text };
}

export const centerOf = ({ height, width, x, y }: Rect): Point => ({ x: x + width / 2, y: y + height / 2 });

/** The room of the text in a field where the visitor writes, with the size of its font in pixels. */
export type TextField = { fontSize: number } & Rect;

/** How many characters the last line of a text has, in a field that breaks its lines after a space or a hyphen. */
function lastLineLength(text: string, longestLine: number): number {
  let length = 0;
  for (const word of text.slice(text.lastIndexOf('\n') + 1).split(/(?<=[ -])/)) {
    if (length + word.trimEnd().length > longestLine) length = 0;
    length += word.length;
    // a word longer than a line, such as an address, breaks anywhere
    if (word.trimEnd().length > longestLine) length = ((length - 1) % longestLine) + 1;
  }
  return Math.min(length, longestLine);
}

/**
 * Where a text ends in its field, on the last line: the visitor writes there. The font is monospaced, and its characters
 * are half as wide as its size.
 */
export function caretPoint({ fontSize, height, width, x, y }: TextField, text: string): Point {
  const characterWidth = fontSize / 2;
  const length = lastLineLength(text, Math.floor(width / characterWidth));
  return { x: x + length * characterWidth, y: y + height - 1.5 * fontSize };
}
