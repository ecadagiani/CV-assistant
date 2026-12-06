/* eslint-disable react/no-unknown-property */
import { MarchingCube, MarchingCubes } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { defaults } from 'lodash';
import PropTypes from 'prop-types';
import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Vector3 } from 'three';

import { useMobile } from 'src/hooks/useDevice';

import { calculateMetaBallMovement, getInitialMetaBallMovement } from './movement';

// eslint-disable-next-line react-refresh/only-export-components -- only slows hot reload in development
export const defaultOptions = {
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

const optionsPropTypes = PropTypes.shape({
  bounceForce: PropTypes.number,
  bounceThreshold: PropTypes.number,
  center: PropTypes.instanceOf(Vector3),
  centeringForce: PropTypes.number,
  clampToEdges: PropTypes.bool,
  directionChangeThreshold: PropTypes.number,
  directionSmoothingFactor: PropTypes.number,
  edgeDistanceThreshold: PropTypes.number,
  edgeRepulsionForce: PropTypes.number,
  edges: PropTypes.shape({
    max: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number, z: PropTypes.number }),
    min: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number, z: PropTypes.number }),
  }),
  noiseScale: PropTypes.number,
  speed: PropTypes.number,
});

export const MetaBall = React.forwardRef(
  ({ childsRef, color, index, options: _options = undefined, spawnMode, strength, subtract, ...rest }, forwardRef) => {
    const marchingCubeRef = useRef();
    const directionRef = useRef();
    const isPositionInitializedRef = useRef(false);
    const options = useMemo(() => defaults({ ..._options }, defaultOptions), [_options]);

    useImperativeHandle(forwardRef, () => {
      marchingCubeRef.current.strength = strength;
      marchingCubeRef.current.directionRef = directionRef;
      return marchingCubeRef.current;
    }, [strength]);

    useFrame(({ clock }) => {
      const time = clock.getElapsedTime();
      if (!marchingCubeRef.current) return;

      // on first render, set the position and direction of the ball
      if (!isPositionInitializedRef.current) {
        const { direction, position } = getInitialMetaBallMovement(strength, spawnMode, options);
        marchingCubeRef.current.position.copy(position);
        // eslint-disable-next-line no-param-reassign
        directionRef.current = direction.clone();
        // eslint-disable-next-line no-param-reassign
        isPositionInitializedRef.current = true;
      }

      const otherBalls = (childsRef?.current || [])
        .filter((el) => el.uuid !== marchingCubeRef.current.uuid)
        .map((ball) => ({
          direction: ball.directionRef.current,
          position: ball.position,
          size: ball.strength,
          uuid: ball.uuid,
        }));

      // update the position and direction of the ball
      const { direction, position } = calculateMetaBallMovement(
        {
          direction: directionRef.current,
          index,
          otherBalls,
          position: marchingCubeRef.current.position,
          size: strength,
          time,
        },
        options,
      );
      marchingCubeRef.current.position.copy(position);
      directionRef.current = direction.clone();
    });

    return <MarchingCube color={color} ref={marchingCubeRef} strength={strength} subtract={subtract} {...rest} />;
  },
);

MetaBall.propTypes = {
  childsRef: PropTypes.oneOfType([PropTypes.shape({ current: PropTypes.arrayOf(PropTypes.object) }), PropTypes.func]),
  color: PropTypes.string,
  index: PropTypes.number,
  options: optionsPropTypes,
  spawnMode: PropTypes.oneOf(['inside', 'outside', 'center']),
  strength: PropTypes.number,
  subtract: PropTypes.number,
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
  thickness = 0.15,
}) {
  const isMobile = useMobile();

  const metaBallsRef = useRef([]);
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
          // eslint-disable-next-line react/no-array-index-key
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
      <meshStandardMaterial fog roughness={roughness} thickness={thickness} vertexColors />
    </MarchingCubes>
  );
}

LavaLamp.propTypes = {
  metaBalls: PropTypes.arrayOf(
    PropTypes.shape({
      color: PropTypes.string,
      spawnMode: PropTypes.oneOf(['inside', 'outside', 'center']),
      strength: PropTypes.number,
      subtract: PropTypes.number,
    }),
  ),
  options: optionsPropTypes,
  roughness: PropTypes.number,
  thickness: PropTypes.number,
};
export default LavaLamp;
