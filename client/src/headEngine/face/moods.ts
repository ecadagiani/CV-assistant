import { moveToward, smooth } from '../math';

/** How long each mood takes to come or to go, in seconds. */
const FADE_TIMES = { off: 1.1, talking: 0.4, thinking: 0.4 };

type Goals = { isOff: boolean; isTalking: boolean; isThinking: boolean };
/** Each one from 0 to 1. */
type Moods = { isMoving: boolean; off: number; talking: number; thinking: number };

/** Fades from one mood of the head to the next. */
export function createMoods({ isOff: startsOff }: Pick<Goals, 'isOff'>) {
  let shares = { off: startsOff ? 1 : 0, talking: 0, thinking: 0 };

  return {
    step: (dt: number, { isOff, isTalking, isThinking }: Goals): Moods => {
      const before = shares;
      shares = {
        off: moveToward(before.off, isOff ? 1 : 0, dt / FADE_TIMES.off),
        talking: moveToward(before.talking, isTalking ? 1 : 0, dt / FADE_TIMES.talking),
        thinking: moveToward(before.thinking, isThinking ? 1 : 0, dt / FADE_TIMES.thinking),
      };
      return {
        isMoving: shares.off !== before.off || shares.talking !== before.talking || shares.thinking !== before.thinking,
        off: smooth(shares.off),
        talking: smooth(shares.talking),
        thinking: smooth(shares.thinking),
      };
    },
  };
}
