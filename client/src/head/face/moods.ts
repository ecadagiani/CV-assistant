import { moveToward, smooth } from '../math.ts';

/** How long each one takes to come or to go, in seconds. */
const TIMES = { off: 1.1, talking: 0.4, thinking: 0.4 };

type Goals = { isOff: boolean; isTalking: boolean; isThinking: boolean };
/** Each one from 0 to 1. */
type Moods = { isMoving: boolean; off: number; talking: number; thinking: number };

/** The head does not go from one state to the other at once: each one fades in and out. */
export function createMoods({ isOff }: Pick<Goals, 'isOff'>) {
  let off = isOff ? 1 : 0;
  let talking = 0;
  let thinking = 0;

  return {
    step: (dt: number, goals: Goals): Moods => {
      const before = [off, talking, thinking];
      off = moveToward(off, goals.isOff ? 1 : 0, dt / TIMES.off);
      talking = moveToward(talking, goals.isTalking ? 1 : 0, dt / TIMES.talking);
      thinking = moveToward(thinking, goals.isThinking ? 1 : 0, dt / TIMES.thinking);
      return {
        isMoving: [off, talking, thinking].some((share, i) => share !== before[i]),
        off: smooth(off),
        talking: smooth(talking),
        thinking: smooth(thinking),
      };
    },
  };
}
