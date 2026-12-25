/** What the head looks at, and for how long. */
import type { PageActivity } from '../types';

/** What holds the attention of the head. */
export type Occupation = 'speaking' | Exclude<PageActivity, 'off'>;

type Subject = 'away' | 'caret' | 'glance' | 'pointer' | 'text' | 'up' | 'visitor';
export type Range = readonly [low: number, high: number];

export type Look = {
  /** How long it lasts, in seconds. */
  stay: Range;
  subject: Subject;
  /** The share of the way that the head turns: a glance hardly moves it. */
  turn: number;
};
type WeightedLook = readonly [weight: number, look: Look];

const look = (subject: Subject, turn: number, ...stay: Range): Look => ({ stay, subject, turn });

/** The look that comes with each change of occupation. */
export const FIRST_LOOKS: Record<Occupation, Look> = {
  idle: look('visitor', 1, 1.6, 2.6),
  listening: look('caret', 0.85, 1.4, 2.4),
  reading: look('text', 0.9, 2, 4),
  speaking: look('visitor', 1, 5, 5),
  // most answers come within two seconds: the head would turn away only to come back at once
  thinking: look('visitor', 1, 2.6, 3.2),
};

/** The looks that follow, each with its weight in the draw. */
const NEXT_LOOKS: Record<Occupation, readonly WeightedLook[]> = {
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
  speaking: [[1, look('visitor', 1, 4, 6)]],
  thinking: [
    [6, look('up', 0.8, 0.9, 2)],
    [2, look('away', 0.7, 0.8, 1.5)],
    [1, look('visitor', 0.8, 0.5, 0.9)],
  ],
};

/** The probability of coming back to the visitor after a look at anything else. */
const BACK_TO_VISITOR = 0.72;

/** At a mouse that travels. */
export const POINTER_LOOK = look('pointer', 0.85, 1, 1.8);

/** The looks at nothing: angles from the visitor, on either side. A negative pitch is upward. */
export const NOWHERE: Partial<Record<Subject, { pitch: Range; yaw: Range }>> = {
  away: { pitch: [-0.22, 0.2], yaw: [0.35, 0.75] },
  glance: { pitch: [-0.12, 0.2], yaw: [0.16, 0.42] },
  up: { pitch: [-0.42, -0.24], yaw: [0.25, 0.55] },
};

function draw(looks: readonly WeightedLook[], random: () => number): Look | undefined {
  let left = random() * looks.reduce((total, [weight]) => total + weight, 0);
  for (const [weight, drawn] of looks) {
    left -= weight;
    if (left <= 0) return drawn;
  }
  return undefined;
}

/** Draws the look that comes after one at this subject. */
export function nextLook(occupation: Occupation, subject: Subject, random: () => number): Look {
  const looks = NEXT_LOOKS[occupation];
  const visitor = looks.find(([, { subject: next }]) => next === 'visitor')?.[1] ?? FIRST_LOOKS.idle;
  const isFree = subject === 'visitor' || occupation === 'thinking' || random() > BACK_TO_VISITOR;
  if (!isFree) return visitor;
  const others = looks.filter(([, { subject: next }]) => next !== subject);
  return draw(others, random) ?? visitor;
}
