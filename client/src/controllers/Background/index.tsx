import { LavaLamp } from 'react-lava-lamp';

import { SceneContainer } from './styles';
import useMetaBalls from './useMetaBalls';
import useSkyColor from './useSkyColor';

/** The environment map that lights the balls, served by the API. */
const ENVIRONMENT = `${import.meta.env.VITE_API_URL}/images/environment3d.hdr`;

/**
 * The lava lamp behind the chat, with a ball for each message, over the sky color of the time of day. In 3D, a floor
 * of that color fades into the fog and draws the horizon. The lamp loads three.js in a chunk of its own, and draws in
 * 2D when the browser cannot draw in 3D.
 */
function Background() {
  const balls = useMetaBalls();
  const skyColor = useSkyColor();

  return (
    <SceneContainer $backgroundColor={skyColor}>
      <LavaLamp balls={balls} environment={ENVIRONMENT} fogColor={skyColor} ground={skyColor} lightColor={skyColor} />
    </SceneContainer>
  );
}

export default Background;
