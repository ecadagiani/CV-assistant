import type { Vector } from './math.ts';

import { normalize, rotation } from './math.ts';

/**
 * How the head stands when it looks at the visitor: the camera is a little aside, so that the cubes show their edges,
 * and low, so that the head looks down at whoever faces it. It never moves.
 */
export const VISITOR = { pitch: 0.09, yaw: -0.3 };

/** The axes of the camera, as columns: right, up, and back toward the visitor. */
export const CAMERA_AXES = rotation({ ...VISITOR, roll: 0 });

/** One hard light, high on the left and in front. */
export const TO_LIGHT: Vector = normalize([-0.56, 0.64, 0.53]);
