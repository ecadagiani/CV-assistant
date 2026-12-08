import type { Dispatch, SetStateAction } from 'react';

import { memo, useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Vector3 } from 'three';

import type { MetaBallMovement, MovementOptions, SpawnMode } from './movement';

import { calculateMetaBallMovement, getInitialMetaBallMovement } from './movement';

// largely inspired by https://github.com/404ryannotfound
// https://codepen.io/404ryannotfound/pen/gOpXpMM

const Container = styled.div<{ $background: string | undefined }>`
  background: ${({ $background }) => $background};
  height: 100%;
  width: 100%;
`;

const LavaContainer = styled.div`
  filter: url('#goo');
  position: absolute;
  height: 100%;
  width: 100%;
  top: 0;
  left: 0;
`;

const wobbleAnimation = keyframes`
  50% {
   border-radius: 42% 58% 70% 30% / 45% 45% 55% 55%;
  }
  100% {
   border-radius: 38% 52% 75% 36% / 50% 40% 50% 60%;
  }
`;

const Blob = styled.div<{ $color: string; $wobbleSpeed: number }>`
  border-radius: 50%;
  background: ${({ $color }) => $color};
  position: absolute;
  transform: translate(-50%, -50%);
  animation: ${wobbleAnimation} ${(props) => props.$wobbleSpeed}s ease-in-out alternate infinite;
`;

const defaultOptions: MovementOptions = {
  bounceForce: 1,
  bounceThreshold: 0.25,
  center: new Vector3(0.5, 0.5, 0.5),
  centeringForce: 0.000002,
  clampToEdges: false,
  directionChangeThreshold: 0.75,
  directionSmoothingFactor: 0.3,
  edgeDistanceThreshold: 0.05,
  edgeRepulsionForce: 0.01,
  edges: {
    x: { max: 1, min: 0 },
    y: { max: 1, min: 0 },
    z: { max: 1, min: 0 },
  },
  noiseScale: 0,
  speed: 0.0002,
};

interface Ball2D {
  color?: string | undefined;
  size?: number | undefined;
  spawnMode?: SpawnMode | undefined;
  wobbleSpeed?: number | undefined;
}

interface BallProps extends Ball2D {
  /** Where the ball is and where it goes: null until its first move. */
  coordinate: MetaBallMovement | null | undefined;
  index: number;
  setCoordinates: Dispatch<SetStateAction<(MetaBallMovement | null)[]>>;
}

function Ball({
  color = '#e8630a',
  coordinate,
  index,
  setCoordinates,
  size = 200,
  spawnMode = 'center',
  wobbleSpeed = 5,
}: BallProps) {
  const timeRef = useRef(new Date().getTime());

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCoordinates((prevCoordinates) => {
        const newCoordinates = [...prevCoordinates];
        const previous = prevCoordinates[index];

        if (!previous) {
          newCoordinates[index] = getInitialMetaBallMovement(0, spawnMode, defaultOptions);
          return newCoordinates;
        }

        const time = (new Date().getTime() - timeRef.current) / 1000;

        const otherBalls = prevCoordinates.flatMap((ball, i) =>
          i !== index && ball ? [{ position: ball.position, size: 0 }] : [],
        );

        // update the position and direction of the ball
        newCoordinates[index] = calculateMetaBallMovement(
          {
            direction: previous.direction,
            index,
            otherBalls,
            position: previous.position,
            size: 0,
            time,
          },
          defaultOptions,
        );
        return newCoordinates;
      });
    }, 10);
    return () => {
      clearInterval(intervalId);
    };
  }, [size, index, spawnMode, setCoordinates]);

  return (
    <Blob
      $color={color}
      $wobbleSpeed={wobbleSpeed}
      style={{
        height: size,
        left: `${(coordinate?.position.x ?? 0) * 100}%`,
        top: `${(coordinate?.position.y ?? 0) * 100}%`,
        width: size,
      }}
    />
  );
}
const MemoizedBall = memo(Ball);

interface LavaLamp2DProps {
  backgroundColor?: string | undefined;
  balls?: Ball2D[] | undefined;
}

function LavaLamp2D({
  backgroundColor,
  balls = [
    {
      color: 'indianred',
      size: 200,
    },
    {
      color: 'skyblue',
      size: 330,
    },
  ],
}: LavaLamp2DProps) {
  const [coordinates, setCoordinates] = useState<(MetaBallMovement | null)[]>(balls.map(() => null));

  useEffect(() => {
    setCoordinates((prevCoordinates) => {
      if (balls.length === prevCoordinates.length) {
        return prevCoordinates;
      }
      if (balls.length < prevCoordinates.length) {
        return prevCoordinates.slice(0, balls.length);
      }
      return balls.map((_, index) => prevCoordinates[index] ?? null);
    });
  }, [balls]);

  return (
    <Container $background={backgroundColor}>
      <LavaContainer>
        {balls.map((ball, index) => (
          <MemoizedBall
            coordinate={coordinates[index]}
            index={index}
            key={index}
            setCoordinates={setCoordinates}
            {...ball}
          />
        ))}
      </LavaContainer>
      <svg version="1.1" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="goo">
            <feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="10" />
            <feColorMatrix in="blur" mode="matrix" result="goo" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>
      </svg>
    </Container>
  );
}

export default LavaLamp2D;
