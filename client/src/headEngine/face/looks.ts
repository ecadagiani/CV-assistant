/** What the head looks at, and for how long. */
import type { PageActivity } from '../types';

/** What holds the attention of the head. When the connection is lost, nothing does. */
export type Occupation = 'speaking' | Exclude<PageActivity, 'off'>;

type Subject = 'away' | 'caret' | 'glance' | 'pointer' | 'text' | 'up' | 'visitor';
export type Range = readonly [low: number, high: number];
/** How long it lasts, in seconds, and the share of the way that the head turns: a glance hardly moves it. */
export type Look = { stay: Range; subject: Subject; turn: number };

const look = (subject: Subject, turn: number, ...stay: Range): Look => ({ stay, subject, turn });

/** The look that comes with each change of occupation. */
export const FIRST_LOOKS: Record<Occupation, Look> = {
  idle: look('visitor', 1, 1.6, 2.6),
  listening: look('caret', 0.85, 1.4, 2.4),
  reading: look('text', 0.9, 2, 4),
  speaking: look('visitor', 1, 5, 5),
  // a prepared answer takes a second, and the LLM two: the head would turn away only to come back at once
  thinking: look('visitor', 1, 2.6, 3.2),
};

/** The looks that follow, each with its weight in the draw. */
export const NEXT_LOOKS: Record<Occupation, readonly (readonly [weight: number, look: Look])[]> = {
  idle: [
    [5, look('visitor', 1, 3.6, 7.5)],
    [3, look('away', 0.9, 1.8, 3.8)],
    [2, look('glance', 0.12, 0.6, 1.3)],
    [1, look('caret', 0.6, 0.8, 1.6)],
    [1, look('text', 0.6, 0.9, 1.8)],
  ],
  listening: [
    [6, look('caret', 0.85, 1.6, 3.8)],
    [4, look('visitor', 0.95, 0.8, 1.6)],
  ],
  reading: [
    [5, look('text', 0.9, 3, 6)],
    [3, look('visitor', 0.8, 1.6, 3)],
    [1, look('away', 0.6, 1, 2)],
  ],
  // whoever speaks to you looks at you
  speaking: [[1, look('visitor', 1, 4, 6)]],
  thinking: [
    [6, look('up', 0.8, 0.9, 2)],
    [2, look('away', 0.7, 0.8, 1.5)],
    [1, look('visitor', 0.8, 0.5, 0.9)],
  ],
};

/** A pointer that travels catches the eye. */
export const POINTER_LOOK = look('pointer', 0.85, 1, 1.8);

/** Where the head looks when it looks at nothing: angles from the visitor, on either side, a negative pitch upward. */
export const NOWHERE: Partial<Record<Subject, { pitch: Range; yaw: Range }>> = {
  away: { pitch: [-0.22, 0.2], yaw: [0.35, 0.75] },
  glance: { pitch: [-0.12, 0.2], yaw: [0.16, 0.42] },
  up: { pitch: [-0.42, -0.24], yaw: [0.25, 0.55] },
};
