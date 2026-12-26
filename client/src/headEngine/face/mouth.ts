import { atRest, clamp, follow, smooth } from '../math';

/** The head speaks without effort: its jaw never drops. */
const JAW = { curve: 0.8, widest: 0.62 };
const STIFFNESS = 27;
const ECHO_STIFFNESS = 5;
/** Less open than this, the mouth is closed. */
const CLOSED = 2e-3;

type Mouth = {
  /** The opening again, later and softer, from 0 to 1: the head nods along with it. */
  echo: number;
  isMoving: boolean;
  /** The opening of the jaw, as a share of what the mesh allows. */
  jaw: number;
  /** How fast the mouth moves, from 0 to 1. */
  liveliness: number;
};

export function createMouth() {
  let mouth = atRest(0);
  let echo = atRest(0);

  return {
    /** `opening` goes from 0 to 1. */
    step: (dt: number, opening: number): Mouth => {
      mouth = follow(mouth, opening, STIFFNESS, dt);
      echo = follow(echo, mouth.value, ECHO_STIFFNESS, dt);
      return {
        echo: echo.value,
        isMoving: opening > 0 || mouth.value > CLOSED,
        jaw: JAW.widest * clamp(mouth.value, 0, 1) ** JAW.curve,
        liveliness: smooth(Math.abs(mouth.velocity) * 0.8),
      };
    },
  };
}
