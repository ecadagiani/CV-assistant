import { Bounds, Environment, PerspectiveCamera } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import Color from 'color';
import { useEffect, useState } from 'react';
import { useErrorBoundary } from 'use-error-boundary';

import type { MetaBallConfig } from './LavaLamp';

import CameraController from './CameraController';
import Ground from './Ground';
import LavaLamp from './LavaLamp';
import LavaLamp2D from './LavaLamp2D';
import Lights from './Lights';
import { getMetaBallColor } from './metaBallColor';
import { SceneContainer } from './styles';

function getSkyBackgroundColor(date = new Date()) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const time = hours + minutes / 60;

  // Define color stops for different times of day
  const colorStops = [
    { color: new Color('hsla(20, 90%, 96%, 1)'), time: 0 }, // Night: very light red
    { color: new Color('hsla(200, 90%, 97%, 1)'), time: 6 }, // Morning: very light warm white
    { color: new Color('hsla(200, 100%, 99%, 1)'), time: 12 }, // Noon: very light blue-white
    { color: new Color('hsla(25, 100%, 97%, 1)'), time: 20 }, // Dusk: very light peach
    { color: new Color('hsla(20, 90%, 96%, 1)'), time: 24 }, // Night: (same as 0)
  ];

  // Find the two color stops to interpolate between
  const lowerIndex = colorStops.findIndex((stop) => stop.time > time) - 1;

  const lowerStop = colorStops[lowerIndex];
  const upperStop = colorStops[lowerIndex + 1];
  if (!lowerStop || !upperStop) throw new TypeError(`No sky color for ${date.toISOString()}`);

  // Calculate the interpolation factor
  const factor = (time - lowerStop.time) / (upperStop.time - lowerStop.time);

  // Interpolate between the two colors
  const resultColor = lowerStop.color.mix(upperStop.color, factor);

  // Return the color as an rgba string
  return resultColor.hex();
}

function Scene3D({ metaBalls }: { metaBalls: MetaBallConfig[] }) {
  const { didCatch, ErrorBoundary } = useErrorBoundary();
  const [backgroundColor, setBackgroundColor] = useState(getSkyBackgroundColor);

  useEffect(() => {
    const interval = setInterval(() => {
      setBackgroundColor(getSkyBackgroundColor());
    }, 60000); // Every minute

    return () => {
      clearInterval(interval);
    };
  }, []);

  const balls2D = metaBalls.map((ball, index) => ({
    color: getMetaBallColor(0),
    size: Math.round(Math.abs(Math.cos(index)) * 200) + 100,
    spawnMode: ball.spawnMode,
  }));

  return (
    <SceneContainer>
      {didCatch ? (
        <LavaLamp2D backgroundColor={backgroundColor} balls={balls2D} />
      ) : (
        <ErrorBoundary>
          <Canvas dpr={[1, 1.5]} shadows="percentage">
            <PerspectiveCamera fov={15} makeDefault position={[0, 0, 5]} />
            <fog args={[backgroundColor, 5, 60]} attach="fog" />
            <color args={[backgroundColor]} attach="background" />
            <Environment files={`${import.meta.env.VITE_API_URL}/images/environment3d.hdr`} />
            <Lights color={backgroundColor} />
            <Ground color={backgroundColor} />
            <CameraController />
            <LavaLamp
              metaBalls={metaBalls}
              options={{
                clampToEdges: false,
              }}
              roughness={1}
            />
            <Bounds clip fit margin={1} maxDuration={0} observe>
              {/* zoom to fit the Lavalamp MarchingCube inside the bounds */}
              <mesh visible={false}>
                {/* simple box 1,1, same size than LavaLamp MarchingCube */}
                <boxGeometry />
              </mesh>
            </Bounds>
          </Canvas>
        </ErrorBoundary>
      )}
    </SceneContainer>
  );
}

export default Scene3D;
