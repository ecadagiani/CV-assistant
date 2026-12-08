/* eslint-disable react/no-unknown-property */
import { Plane } from '@react-three/drei';

interface GroundProps {
  color?: string | undefined;
  groundLevel?: number | undefined;
  groundSize?: number | undefined;
}

function Ground({ color = 'white', groundLevel = -0.5, groundSize = 500 }: GroundProps) {
  return (
    <>
      <Plane
        args={[groundSize, groundSize, groundSize]}
        position={[0, groundLevel, 0]}
        receiveShadow
        renderOrder={100000}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial color={color} roughness={1} />
      </Plane>
      <Plane
        args={[groundSize, groundSize, groundSize]}
        position={[0, groundLevel, 0]}
        receiveShadow
        renderOrder={100000}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <shadowMaterial color="#251005" opacity={0.25} transparent />
      </Plane>
    </>
  );
}

export default Ground;
