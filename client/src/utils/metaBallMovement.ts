import random from 'lodash/random';

import { Vector3 } from './vector3';

type AxisRange = {
  max: number;
  min: number;
};

/** The box the meta balls move in. */
export type SceneEdges = {
  x: AxisRange;
  y: AxisRange;
  z: AxisRange;
};

export type MovementOptions = {
  /** Force to bounce the meta ball. */
  bounceForce: number;
  /** Distance between balls to bounce. */
  bounceThreshold: number;
  center: Vector3;
  /** Force to center the meta ball. */
  centeringForce: number;
  /** Whether to clamp the meta ball to the edges of the scene. */
  clampToEdges: boolean;
  /** To avoid a drastic change of direction: minimum angle from which the change is smoothed, 0-1. */
  directionChangeThreshold: number;
  /** Factor to smooth the change of direction, 0-1. */
  directionSmoothingFactor: number;
  /** Distance to the edges from which they repulse. */
  edgeDistanceThreshold: number;
  /** Force to repulse the meta ball from the edges. */
  edgeRepulsionForce: number;
  edges: SceneEdges;
  noiseScale: number;
  speed: number;
};

export type SpawnMode = 'center' | 'inside' | 'outside';

/** A ball of the lava lamp. */
export type MetaBallConfig = {
  /** A CSS color. */
  color: string;
  spawnMode: SpawnMode;
  strength: number;
  subtract: number;
};

type BallEdges = {
  max: Vector3;
  min: Vector3;
};

type OtherBall = {
  position: Vector3;
  size: number;
};

/** Where a meta ball is and where it goes. */
export type MetaBallMovement = {
  direction: Vector3;
  position: Vector3;
};

export function getMetaBallEdges(metaBallSize: number, edges: SceneEdges): BallEdges {
  const radius = metaBallSize / 2;
  return {
    max: new Vector3(edges.x.max - radius, edges.y.max - radius, edges.z.max - radius),
    min: new Vector3(edges.x.min + radius, edges.y.min + radius, edges.z.min + radius),
  };
}

export function calculateCenteringVector(
  position: Vector3,
  direction: Vector3,
  options: Pick<MovementOptions, 'center' | 'centeringForce'>,
): Vector3 {
  const directionToCenter = options.center.clone().sub(position);
  const distanceToCenter = position.distanceTo(options.center);
  // strong when far, weak when close, weak when moving towards, strong when moving away. (angle=0 if aligned, 0.5 if perpendicular, 1 if opposite)
  const centeringForce = distanceToCenter * options.centeringForce * (direction.angleTo(directionToCenter) / Math.PI);
  return directionToCenter.normalize().multiplyScalar(centeringForce);
}

export function getInitialMetaBallMovement(
  metaBallSize: number,
  spawnMode: SpawnMode | undefined,
  options: MovementOptions,
): MetaBallMovement {
  const edges = getMetaBallEdges(metaBallSize, options.edges);
  let position;
  let direction;
  switch (spawnMode) {
    case 'center': {
      position = new Vector3(
        random(options.center.x - 0.001, options.center.x + 0.001, true),
        random(options.center.y - 0.001, options.center.y + 0.001, true),
        random(options.center.z - 0.001, options.center.z + 0.001, true),
      );
      direction = new Vector3(random(-1, 1, true), random(-1, 1, true), random(-1, 1, true));
      direction.normalize().multiplyScalar(options.speed);
      break;
    }
    case 'inside':
    case undefined: {
      position = new Vector3(
        random(edges.min.x, edges.max.x),
        random(edges.min.y, edges.max.y),
        random(edges.min.z, edges.max.z),
      );
      direction = new Vector3(random(-1, 1, true), random(-1, 1, true), random(-1, 1, true));
      direction.normalize().multiplyScalar(options.speed);
      break;
    }
    case 'outside': {
      position = new Vector3(
        random(0, 1, false)
          ? random(edges.min.x - metaBallSize, edges.min.x, true)
          : random(edges.max.x, edges.max.x + metaBallSize, true),
        random(0, 1, false)
          ? random(edges.min.y - metaBallSize, edges.min.y, true)
          : random(edges.max.y, edges.max.y + metaBallSize, true),
        random(0, 1, false)
          ? random(edges.min.z - metaBallSize, edges.min.z, true)
          : random(edges.max.z, edges.max.z + metaBallSize, true),
      );
      direction = calculateCenteringVector(position, new Vector3(0, 0, 0), options);
      direction.normalize().multiplyScalar(options.speed);
      break;
    }
  }

  return {
    direction,
    position,
  };
}

export function calculateEdgeRepulsionVector(
  position: Vector3,
  edges: BallEdges,
  options: Pick<MovementOptions, 'edgeDistanceThreshold' | 'edgeRepulsionForce'>,
): Vector3 {
  const calculateAxisRepulsion = (distToMin: number, distToMax: number) => {
    let repulsion = 0;
    if (distToMin < options.edgeDistanceThreshold) {
      repulsion += options.edgeRepulsionForce * (1 - distToMin / options.edgeDistanceThreshold);
    }
    if (distToMax < options.edgeDistanceThreshold) {
      repulsion -= options.edgeRepulsionForce * (1 - distToMax / options.edgeDistanceThreshold);
    }
    return repulsion;
  };

  // Calculate distances to each boundary
  const distMin = position.clone().sub(edges.min);
  const distMax = edges.max.clone().sub(position);

  // Apply repulsion force for each axis
  return new Vector3(
    calculateAxisRepulsion(distMin.x, distMax.x),
    calculateAxisRepulsion(distMin.y, distMax.y),
    calculateAxisRepulsion(distMin.z, distMax.z),
  );
}

export function calculateNoiseVector(
  time: number,
  index: number,
  options: Pick<MovementOptions, 'noiseScale'>,
): Vector3 {
  return new Vector3(
    Math.sin(time * 0.5 + index) * 0.8,
    Math.cos(time * 0.3 + index * 2),
    Math.sin(time * 0.4 + index * 3) * 0.8,
  ).multiplyScalar(options.noiseScale);
}

/** Calculates the repulsion vector between the current meta ball and the other meta balls of the scene. */
export function calculateOtherBallsRepulsionVector(
  position: Vector3,
  size: number,
  otherBalls: OtherBall[],
  options: Pick<MovementOptions, 'bounceForce' | 'bounceThreshold'>,
): Vector3 {
  const repulsion = new Vector3();

  otherBalls.forEach((ball) => {
    const distance = position.distanceTo(ball.position);
    if (distance <= options.bounceThreshold + size + ball.size) {
      // Repulsion force is stronger when closer, and when the balls are bigger, but weaker when we have many balls
      const repulsionForce = (((size + ball.size) / distance) * options.bounceForce) / otherBalls.length;
      const reverseDirectionToBall = position.clone().sub(ball.position).normalize();
      repulsion.add(reverseDirectionToBall.multiplyScalar(repulsionForce));
    }
  });
  return repulsion;
}

/**
 * Calculates the movement of a meta ball in a 3D scene.
 * @param ball.index - The index of the meta ball, which shifts its noise.
 * @param ball.time - The time factor of the noise.
 * @returns The new position and direction of the meta ball.
 */
export function calculateMetaBallMovement(
  ball: { direction: Vector3; index: number; otherBalls: OtherBall[]; position: Vector3; size: number; time: number },
  options: MovementOptions,
): MetaBallMovement {
  const { direction, index, otherBalls, position, size, time } = ball;
  const edges = getMetaBallEdges(size, options.edges);
  const newPosition = position.clone();
  const newDirection = direction.clone();

  const noiseVector = calculateNoiseVector(time, index, options);
  const centeringVector = calculateCenteringVector(position, direction, options);
  const otherBallsRepulsion = calculateOtherBallsRepulsionVector(position, size, otherBalls, options);
  const edgeForce = calculateEdgeRepulsionVector(newPosition, edges, options);

  newDirection.add(noiseVector);
  newDirection.add(centeringVector);
  newDirection.add(otherBallsRepulsion);
  newDirection.add(edgeForce);

  // Calculate angle from previous direction (angle=0 if aligned, 0.5 if perpendicular, 1 if opposite)
  const angleFromPrevious = newDirection.angleTo(direction) / Math.PI;

  // If the change in direction is too drastic, smooth it out
  if (angleFromPrevious > options.directionChangeThreshold) {
    newDirection.normalize().lerp(direction, options.directionSmoothingFactor);
  }
  // normalize the direction (to put to 1 length), and multiply by the speed. To have a constant speed
  newDirection.normalize().multiplyScalar(options.speed);

  // move the ball througt the direction vector
  newPosition.add(newDirection);

  // security check for the EDGES
  if (options.clampToEdges) newPosition.clamp(edges.min, edges.max);

  return {
    direction: newDirection,
    position: newPosition,
  };
}
