import { atRest, clamp, follow, smooth } from '../math.ts';

/** It speaks without effort: the jaw never drops. */
const JAW = { curve: 0.8, widest: 0.62 };
const STIFFNESS = 27;
/** The head nods after the mouth, more slowly. */
const NOD_STIFFNESS = 5;
/** Slower than this, it does not move any more. */
const CLOSED = 2e-3;

type Mouth = {
  isMoving: boolean;
  /** The opening of the jaw, as a share of what the mesh allows. */
  jaw: number;
  /** How fast it moves, from 0 to 1. */
  liveliness: number;
  /** Its opening from 0 to 1, with a delay. */
  nod: number;
};

export function createMouth() {
  let mouth = atRest(0);
  let nod = atRest(0);

  return {
    step: (dt: number, opening: number): Mouth => {
      mouth = follow(mouth, opening, STIFFNESS, dt);
      nod = follow(nod, mouth.value, NOD_STIFFNESS, dt);
      return {
        isMoving: opening > 0 || mouth.value > CLOSED,
        jaw: JAW.widest * clamp(mouth.value, 0, 1) ** JAW.curve,
        liveliness: smooth(Math.abs(mouth.velocity) * 0.8),
        nod: nod.value,
      };
    },
  };
}
