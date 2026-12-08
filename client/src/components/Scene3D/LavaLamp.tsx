/* eslint-disable react/no-unknown-property */
import type { RefObject } from 'react';
import type { Group } from 'three';

import { MarchingCube, MarchingCubes } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { defaults } from 'lodash';
import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Color, Vector3 } from 'three';

import { useMobile } from 'src/hooks/useDevice';

import type { MovementOptions, SpawnMode } from './movement';

import { calculateMetaBallMovement, getInitialMetaBallMovement } from './movement';

const defaultOptions: MovementOptions = {
  bounceForce: 0.01,
  bounceThreshold: -0.75,
  center: new Vector3(0, 0, 0),
  centeringForce: 0.001,
  clampToEdges: true,
  directionChangeThreshold: 0.75,
  directionSmoothingFactor: 0.3,
  edgeDistanceThreshold: 0.15,
  edgeRepulsionForce: 0.05,
  edges: {
    x: { max: 0.85, min: -0.85 },
    y: { max: 0.6, min: -0.6 },
    z: { max: 0.6, min: -0.85 },
  },
  noiseScale: 0.005,
  speed: 0.001,
};

export interface MetaBallConfig {
  /** A CSS color. */
  color: string;
  spawnMode: SpawnMode;
  strength: number;
  subtract: number;
}

/** The 3D object of a meta ball, with the size its neighbours read to keep away from it. */
type MetaBallHandle = { strength: number } & Group;

interface MetaBallProps extends MetaBallConfig {
  /** The meta balls of the lamp, this one included. */
  childsRef: RefObject<(MetaBallHandle | null)[]>;
  index: number;
  options?: Partial<MovementOptions> | undefined;
}

const MetaBall = React.forwardRef<MetaBallHandle, MetaBallProps>(
  ({ childsRef, color, index, options: optionsProp, spawnMode, strength, subtract }, forwardRef) => {
    const marchingCubeRef = useRef<Group>(null);
    const directionRef = useRef<undefined | Vector3>(undefined);
    const cubeColor = useMemo(() => new Color(color), [color]);
    const options = useMemo(() => defaults({ ...optionsProp }, defaultOptions), [optionsProp]);

    useImperativeHandle(forwardRef, () => {
      if (!marchingCubeRef.current) throw new TypeError('The meta ball is not mounted');
      return Object.assign(marchingCubeRef.current, { strength });
    }, [strength]);

    useFrame(({ clock }) => {
      const time = clock.getElapsedTime();
      const marchingCube = marchingCubeRef.current;
      if (!marchingCube) return;

      // on first render, set the position and direction of the ball
      if (!directionRef.current) {
        const initial = getInitialMetaBallMovement(strength, spawnMode, options);
        marchingCube.position.copy(initial.position);
        directionRef.current = initial.direction.clone();
      }

      const otherBalls = childsRef.current
        .filter((ball) => ball !== null)
        .filter((ball) => ball.uuid !== marchingCube.uuid)
        .map((ball) => ({ position: ball.position, size: ball.strength }));

      // update the position and direction of the ball
      const { direction, position } = calculateMetaBallMovement(
        {
          direction: directionRef.current,
          index,
          otherBalls,
          position: marchingCube.position,
          size: strength,
          time,
        },
        options,
      );
      marchingCube.position.copy(position);
      directionRef.current = direction.clone();
    });

    return <MarchingCube color={cubeColor} ref={marchingCubeRef} strength={strength} subtract={subtract} />;
  },
);

interface LavaLampProps {
  metaBalls?: MetaBallConfig[] | undefined;
  options?: Partial<MovementOptions> | undefined;
  roughness?: number | undefined;
}

function LavaLamp({
  metaBalls = [
    {
      color: 'indianred',
      spawnMode: 'inside',
      strength: 0.4,
      subtract: 15,
    },
    {
      color: 'skyblue',
      spawnMode: 'inside',
      strength: 0.4,
      subtract: 15,
    },
    {
      color: 'teal',
      spawnMode: 'inside',
      strength: 0.4,
      subtract: 15,
    },
  ],
  options,
  roughness = 0.3,
}: LavaLampProps) {
  const isMobile = useMobile();

  const metaBallsRef = useRef<(MetaBallHandle | null)[]>([]);
  useEffect(() => {
    metaBallsRef.current = metaBallsRef.current.slice(0, metaBalls.length);
  }, [metaBalls]);

  return (
    <MarchingCubes
      castShadow
      enableColors
      enableUvs={false}
      maxPolyCount={200000}
      receiveShadow
      resolution={isMobile ? 60 : 100}
    >
      {metaBalls.map((metaBall, index) => (
        <MetaBall
          childsRef={metaBallsRef}
          color={metaBall.color}
          index={index}
          key={index}
          options={options}
          ref={(el) => {
            metaBallsRef.current[index] = el;
          }}
          spawnMode={metaBall.spawnMode}
          strength={metaBall.strength}
          subtract={metaBall.subtract}
        />
      ))}
      <meshStandardMaterial fog roughness={roughness} vertexColors />
    </MarchingCubes>
  );
}

export default LavaLamp;
