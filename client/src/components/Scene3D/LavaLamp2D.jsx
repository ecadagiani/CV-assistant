import PropTypes from 'prop-types';
import { memo, useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Vector3 } from 'three';

import { calculateMetaBallMovement, getInitialMetaBallMovement } from './movement';

// largely inspired by https://github.com/404ryannotfound
// https://codepen.io/404ryannotfound/pen/gOpXpMM

const Container = styled.div`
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

const Blob = styled.div`
  border-radius: 50%;
  background: ${({ $color }) => $color};
  position: absolute;
  transform: translate(-50%, -50%);
  animation: ${wobbleAnimation} ${(props) => props.$wobbleSpeed}s ease-in-out alternate infinite;
`;

const defaultOptions = {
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

const Ball = memo(
  ({
    color = '#e8630a',
    coordinate,
    index,
    setCoordinates,
    size = 200,
    spawnMode = 'center',
    wobbleSpeed = 5,
    ...rest
  }) => {
    const timeRef = useRef(new Date().getTime());

    useEffect(() => {
      const intervalId = setInterval(() => {
        setCoordinates((prevCoordinates) => {
          const newCoordinates = [...prevCoordinates];
          const { direction, position } = prevCoordinates[index];

          if (!position || !direction) {
            const { direction: newDirection, position: newPosition } = getInitialMetaBallMovement(
              0,
              spawnMode,
              defaultOptions,
            );
            newCoordinates[index] = {
              direction: newDirection,
              position: newPosition,
            };
            return newCoordinates;
          }

          const time = (new Date().getTime() - timeRef.current) / 1000;

          const otherBalls = prevCoordinates
            .filter((ball, i) => i !== index && ball.position && ball.direction)
            .map((ball) => ({
              direction: ball.direction,
              position: ball.position,
              size: 0,
            }));

          // update the position and direction of the ball
          const { direction: newDirection, position: newPosition } = calculateMetaBallMovement(
            {
              direction,
              index,
              otherBalls,
              position,
              size: 0,
              time,
            },
            defaultOptions,
          );
          newCoordinates[index] = {
            direction: newDirection,
            position: newPosition,
          };
          return newCoordinates;
        });
      }, 10);
      return () => clearInterval(intervalId);
    }, [size, index, spawnMode, setCoordinates]);

    return (
      <Blob
        $color={color}
        $wobbleSpeed={wobbleSpeed}
        style={{
          height: size,
          left: `${(coordinate?.position?.x || 0) * 100}%`,
          top: `${[coordinate?.position?.y || 0] * 100}%`,
          width: size,
        }}
        {...rest}
      />
    );
  },
);

Ball.propTypes = {
  color: PropTypes.string,
  coordinate: PropTypes.shape({
    direction: PropTypes.instanceOf(Vector3),
    position: PropTypes.instanceOf(Vector3),
  }),
  index: PropTypes.number,
  setCoordinates: PropTypes.func.isRequired,
  size: PropTypes.number,
  spawnMode: PropTypes.oneOf(['inside', 'outside', 'center']),
  wobbleSpeed: PropTypes.number,
};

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
}) {
  const [coordinates, setCoordinates] = useState(
    balls.map(() => ({
      direction: null,
      position: null,
    })),
  );

  useEffect(() => {
    setCoordinates((prevCoordinates) => {
      if (balls.length === prevCoordinates.length) {
        return prevCoordinates;
      }
      if (balls.length < prevCoordinates.length) {
        return prevCoordinates.slice(0, balls.length);
      }
      const newCoordinates = balls.map((ball, index) => {
        if (prevCoordinates[index]) {
          return prevCoordinates[index];
        }
        return {
          direction: null,
          position: null,
        };
      });
      return newCoordinates;
    });
  }, [balls]);

  return (
    <Container $background={backgroundColor}>
      <LavaContainer>
        {balls.map((ball, index) => (
          <Ball
            coordinate={coordinates[index]}
            index={index}
            // eslint-disable-next-line react/no-array-index-key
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

LavaLamp2D.propTypes = {
  backgroundColor: PropTypes.string,
  balls: PropTypes.arrayOf(
    PropTypes.shape({
      color: PropTypes.string,
      size: PropTypes.number,
      spawnMode: PropTypes.oneOf(['inside', 'outside', 'center']),
      wobbleSpeed: PropTypes.number,
    }),
  ),
};

export default LavaLamp2D;
