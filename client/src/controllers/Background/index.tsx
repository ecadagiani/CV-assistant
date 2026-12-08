import Scene3D from 'src/components/Scene3D';

import useMetaBalls from './useMetaBalls';

/** The 3D scene behind the chat, with a ball of the lava lamp for each message. */
function Background() {
  const metaBalls = useMetaBalls();
  return <Scene3D metaBalls={metaBalls} />;
}

export default Background;
