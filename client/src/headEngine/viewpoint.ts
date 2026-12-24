/** What never moves: the camera and the light. */
import type { Vector } from './math';

import { normalize, rotation } from './math';

/** The camera stands a little aside, to show the edges of the cubes, and a little low: the head looks down at it. */
export const FACING_VISITOR = { pitch: 0.09, yaw: -0.3 };

/** The axes of the camera, as columns: right, up, and back toward the visitor. */
export const CAMERA_AXES = rotation({ ...FACING_VISITOR, roll: 0 });

/** One hard light, high in front, on the left. */
export const TO_LIGHT: Vector = normalize([-0.56, 0.64, 0.53]);
