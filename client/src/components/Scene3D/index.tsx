import { Bounds, Environment, PerspectiveCamera } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';

import type { MetaBallConfig } from 'src/utils/metaBallMovement';

import CameraController from './CameraController';
import Ground from './Ground';
import LavaLamp from './LavaLamp';
import Lights from './Lights';

type Scene3DProps = {
  /** The color of the sky, which the fog, the lights and the ground take. */
  backgroundColor: string;
  metaBalls: MetaBallConfig[];
};

/**
 * The 3D lava lamp: three.js, loaded in a chunk of its own (controllers/Background), so import it only with import().
 * It throws when WebGL fails: the parent shows a fallback.
 */
function Scene3D({ backgroundColor, metaBalls }: Scene3DProps) {
  return (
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
  );
}

export default Scene3D;
