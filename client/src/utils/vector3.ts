/** The x, y and z of a point, such as the position of a three.js object. */
type Vector3Like = { x: number; y: number; z: number };

/**
 * A 3D vector with the operations of three.js's Vector3 that the meta balls use, written the same way: the 2D lava
 * lamp moves its balls with it, so the page needs three.js only when it draws the 3D scene.
 * Like three.js, each operation changes the vector and returns it: clone it to keep the original.
 */
export class Vector3 {
  x: number;
  y: number;
  z: number;

  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  static from({ x, y, z }: Vector3Like): Vector3 {
    return new Vector3(x, y, z);
  }

  add(vector: Vector3Like): this {
    this.x += vector.x;
    this.y += vector.y;
    this.z += vector.z;
    return this;
  }

  /** The angle with another vector, in radians: π/2 when one of them has no length. */
  angleTo(vector: Vector3): number {
    const denominator = Math.sqrt(this.lengthSq() * vector.lengthSq());
    if (denominator === 0) return Math.PI / 2;
    const theta = this.dot(vector) / denominator;
    return Math.acos(clamp(theta, -1, 1));
  }

  /** Keeps each axis between the same axis of min and of max. */
  clamp(min: Vector3Like, max: Vector3Like): this {
    this.x = clamp(this.x, min.x, max.x);
    this.y = clamp(this.y, min.y, max.y);
    this.z = clamp(this.z, min.z, max.z);
    return this;
  }

  clone(): Vector3 {
    return new Vector3(this.x, this.y, this.z);
  }

  distanceTo(vector: Vector3Like): number {
    const dx = this.x - vector.x;
    const dy = this.y - vector.y;
    const dz = this.z - vector.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  dot(vector: Vector3Like): number {
    return this.x * vector.x + this.y * vector.y + this.z * vector.z;
  }

  length(): number {
    return Math.sqrt(this.lengthSq());
  }

  lengthSq(): number {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  /** Moves towards another vector by a fraction of the distance, 0-1. */
  lerp(vector: Vector3Like, alpha: number): this {
    this.x += (vector.x - this.x) * alpha;
    this.y += (vector.y - this.y) * alpha;
    this.z += (vector.z - this.z) * alpha;
    return this;
  }

  multiplyScalar(scalar: number): this {
    this.x *= scalar;
    this.y *= scalar;
    this.z *= scalar;
    return this;
  }

  /** Gives the vector a length of 1, keeping its direction; a vector with no length stays as it is. */
  normalize(): this {
    return this.multiplyScalar(1 / (this.length() || 1));
  }

  sub(vector: Vector3Like): this {
    this.x -= vector.x;
    this.y -= vector.y;
    this.z -= vector.z;
    return this;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
