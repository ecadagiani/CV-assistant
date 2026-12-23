import type { Vector } from '../math.ts';

import { rotate, rotation } from '../math.ts';

/** The jaw turns around this point, under the ears (its height, its depth). */
const HINGE = { y: -0.16, z: -0.04 };
/** How far it turns when the mouth is open, in radians. */
const FULL_TURN = 0.23;

/** How much of the turn each vertex takes: the chin all of it, the cheeks and the corners of the lips a part. */
const JAW_SHARE: Readonly<Partial<Record<string, number>>> = {
  H1: 1,
  H2: 1,
  H3: 0.95,
  J1: 0.6,
  K4: 0.25,
  L2: 1,
  L3: 1,
  LD: 1,
  M1: 0.35,
  U0: 0.35,
};
/** The bottom of the mouth, flat against the lips when they are closed, goes back to make a cavity. */
const MOUTH_BOTTOM = { move: [0.05, -0.14, -0.34], name: 'C0' } as const;

/** Where a vertex of the head goes when the mouth opens, from 0 (closed) to 1. */
export function openJaw(name: string, [x, y, z]: Vector, opening: number): Vector {
  if (name === MOUTH_BOTTOM.name) {
    const [right, up, forward] = MOUTH_BOTTOM.move;
    return [x + right * opening, y + up * opening, z + forward * opening];
  }
  const turn = rotation({ pitch: FULL_TURN * opening * (JAW_SHARE[name] ?? 0), roll: 0, yaw: 0 });
  const [right, up, forward] = rotate(turn, [x, y - HINGE.y, z - HINGE.z]);
  return [right, HINGE.y + up, HINGE.z + forward];
}
