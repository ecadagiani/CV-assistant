import type { Ref, RefObject } from 'react';
import type { Group } from 'three';

import { MarchingCube, MarchingCubes } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import defaults from 'lodash/defaults';
import { useImperativeHandle, useRef } from 'react';
import { Color } from 'three';

import type { MetaBallConfig, MovementOptions } from 'src/utils/metaBallMovement';

import { isMobileUserAgent } from 'src/utils/device';
import { calculateMetaBallMovement, getInitialMetaBallMovement } from 'src/utils/metaBallMovement';
import { Vector3 } from 'src/utils/vector3';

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

/** The 3D object of a meta ball, with the size its neighbours read to keep away from it. */
type MetaBallHandle = { strength: number } & Group;

type MetaBallProps = {
  /** The meta balls of the lamp, this one included. */
  childsRef: RefObject<(MetaBallHandle | null)[]>;
  index: number;
  options?: Partial<MovementOptions> | undefined;
  ref?: Ref<MetaBallHandle> | undefined;
} & MetaBallConfig;

function MetaBall({
  childsRef,
  color,
  index,
  options: optionsProp,
  ref,
  spawnMode,
  strength,
  subtract,
}: MetaBallProps) {
  const marchingCubeRef = useRef<Group>(null);
  const directionRef = useRef<undefined | Vector3>(undefined);
  const cubeColor = new Color(color);
  const options = defaults({ ...optionsProp }, defaultOptions);

  useImperativeHandle(ref, () => {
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
      .map((ball) => ({ position: Vector3.from(ball.position), size: ball.strength }));

    // update the position and direction of the ball
    const { direction, position } = calculateMetaBallMovement(
      {
        direction: directionRef.current,
        index,
        otherBalls,
        position: Vector3.from(marchingCube.position),
        size: strength,
        time,
      },
      options,
    );
    marchingCube.position.copy(position);
    directionRef.current = direction.clone();
  });

  return <MarchingCube color={cubeColor} ref={marchingCubeRef} strength={strength} subtract={subtract} />;
}

type LavaLampProps = {
  metaBalls?: MetaBallConfig[] | undefined;
  options?: Partial<MovementOptions> | undefined;
  roughness?: number | undefined;
};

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
  const isMobile = isMobileUserAgent();

  // read by every ball in the frame loop; a removed ball's ref callback sets its slot back to null, which they skip
  const metaBallsRef = useRef<(MetaBallHandle | null)[]>([]);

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
