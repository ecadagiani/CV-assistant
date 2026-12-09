// eslint-disable-next-line no-restricted-imports -- the implementation this vector copies, as the reference
import { Vector3 as ThreeVector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { Vector3 } from './vector3.ts';

const CASES: [number, number, number][] = [
  [0, 0, 0],
  [1, 0, 0],
  [0.3, -0.7, 0.2],
  [-2.5, 4, 0.001],
  [10, 10, -10],
];

const pairs = CASES.flatMap((a) => CASES.map((b) => [a, b] as const));
const toArray = (vector: { x: number; y: number; z: number }) => [vector.x, vector.y, vector.z];

describe('Vector3', () => {
  it.each(pairs)('gives the results of three.js for %j and %j', (a, b) => {
    const ours = () => new Vector3(...a);
    const three = () => new ThreeVector3(...a);
    const ourOther = new Vector3(...b);
    const threeOther = new ThreeVector3(...b);

    expect(toArray(ours().add(ourOther))).toStrictEqual(toArray(three().add(threeOther)));
    expect(toArray(ours().sub(ourOther))).toStrictEqual(toArray(three().sub(threeOther)));
    expect(toArray(ours().multiplyScalar(0.3))).toStrictEqual(toArray(three().multiplyScalar(0.3)));
    expect(toArray(ours().normalize())).toStrictEqual(toArray(three().normalize()));
    expect(toArray(ours().lerp(ourOther, 0.3))).toStrictEqual(toArray(three().lerp(threeOther, 0.3)));
    expect(toArray(ours().clamp(new Vector3(-1, -1, -1), new Vector3(1, 1, 1)))).toStrictEqual(
      toArray(three().clamp(new ThreeVector3(-1, -1, -1), new ThreeVector3(1, 1, 1))),
    );
    expect(ours().distanceTo(ourOther)).toBe(three().distanceTo(threeOther));
    expect(ours().angleTo(ourOther)).toBe(three().angleTo(threeOther));
    expect(ours().length()).toBe(three().length());
  });

  it('changes itself and returns itself, while a clone keeps the original', () => {
    const vector = new Vector3(1, 2, 3);
    const copy = vector.clone();

    expect(vector.add(new Vector3(1, 1, 1))).toBe(vector);
    expect(toArray(vector)).toStrictEqual([2, 3, 4]);
    expect(toArray(copy)).toStrictEqual([1, 2, 3]);
  });

  it('copies the coordinates of another vector', () => {
    expect(toArray(Vector3.from(new ThreeVector3(1, 2, 3)))).toStrictEqual([1, 2, 3]);
  });
});
