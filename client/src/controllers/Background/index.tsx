import { lazy, Suspense } from 'react';

import type { MetaBallConfig } from 'src/utils/metaBallMovement';

import ErrorBoundary from 'src/components/ErrorBoundary';
import LavaLamp2D from 'src/components/LavaLamp2D';
import { getMetaBallColor } from 'src/styles/metaBallColor';
import { canUseWebGL } from 'src/utils/webgl';

import { SceneContainer } from './styles';
import useMetaBalls from './useMetaBalls';
import useSkyColor from './useSkyColor';

// three.js is about half of the client's code: the chat renders without waiting for its chunk
const Scene3D = lazy(() => import('src/components/Scene3D'));

const toBalls2D = (metaBalls: MetaBallConfig[]) =>
  metaBalls.map((ball, index) => ({
    color: getMetaBallColor(0),
    size: Math.round(Math.abs(Math.cos(index)) * 200) + 100,
    spawnMode: ball.spawnMode,
  }));

/**
 * The lava lamp behind the chat, with a ball for each message: in 3D, or in 2D when the browser has no WebGL, when
 * the 3D chunk fails to load or when the scene throws. The sky color fills the page while the 3D chunk loads.
 */
function Background() {
  const metaBalls = useMetaBalls();
  const backgroundColor = useSkyColor();
  const lavaLamp2D = <LavaLamp2D backgroundColor={backgroundColor} balls={toBalls2D(metaBalls)} />;

  return (
    <SceneContainer $backgroundColor={backgroundColor}>
      {canUseWebGL() ? (
        <ErrorBoundary fallback={lavaLamp2D}>
          <Suspense fallback={null}>
            <Scene3D backgroundColor={backgroundColor} metaBalls={metaBalls} />
          </Suspense>
        </ErrorBoundary>
      ) : (
        lavaLamp2D
      )}
    </SceneContainer>
  );
}

export default Background;
