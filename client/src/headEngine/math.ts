/** The arithmetic of movement: time is an argument, so every function is pure. */

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** From `a` to `b` as the share goes from 0 to 1. */
export const mix = (a: number, b: number, share: number): number => a + (b - a) * share;

/** From 0 to 1, with a gentle start and a gentle end. */
export function smooth(share: number): number {
  const x = clamp(share, 0, 1);
  return x * x * (3 - 2 * x);
}

/** One step toward a goal, which it never passes. */
export const moveToward = (value: number, goal: number, step: number): number =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);

type Spring = { value: number; velocity: number };

export const atRest = (value: number): Spring => ({ value, velocity: 0 });

/** One step of a critically damped spring: it never overshoots, and moves the same at any frame rate. */
export function follow({ value, velocity }: Spring, target: number, stiffness: number, dt: number): Spring {
  const offset = value - target;
  const change = (velocity + stiffness * offset) * dt;
  const decay = Math.exp(-stiffness * dt);
  return {
    value: target + (offset + change) * decay,
    velocity: (velocity - stiffness * change) * decay,
  };
}

export type Vector = readonly [number, number, number];

export const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function normalize([x, y, z]: Vector): Vector {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/** 3 × 3, column by column, as WebGL reads it. */
export type Matrix = readonly [...Vector, ...Vector, ...Vector];

/** In radians. A positive pitch looks down, a positive yaw to the right of the screen. */
export type Angles = { pitch: number; roll: number; yaw: number };

/** The rotation of a head that rolls, then nods, then turns. */
export function rotation({ pitch, roll, yaw }: Angles): Matrix {
  const [cosYaw, sinYaw] = [Math.cos(yaw), Math.sin(yaw)];
  const [cosPitch, sinPitch] = [Math.cos(pitch), Math.sin(pitch)];
  const [cosRoll, sinRoll] = [Math.cos(roll), Math.sin(roll)];
  return [
    cosYaw * cosRoll + sinYaw * sinPitch * sinRoll,
    cosPitch * sinRoll,
    -sinYaw * cosRoll + cosYaw * sinPitch * sinRoll,
    -cosYaw * sinRoll + sinYaw * sinPitch * cosRoll,
    cosPitch * cosRoll,
    sinYaw * sinRoll + cosYaw * sinPitch * cosRoll,
    sinYaw * cosPitch,
    -sinPitch,
    cosYaw * cosPitch,
  ];
}

export const rotate = (m: Matrix, [x, y, z]: Vector): Vector => [
  m[0] * x + m[3] * y + m[6] * z,
  m[1] * x + m[4] * y + m[7] * z,
  m[2] * x + m[5] * y + m[8] * z,
];
