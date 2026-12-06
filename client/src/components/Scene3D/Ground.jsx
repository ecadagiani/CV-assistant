/* eslint-disable react/no-unknown-property */
import { Plane } from '@react-three/drei';
import PropTypes from 'prop-types';

function Ground({ color = 'white', groundLevel = -0.5, groundSize = 500 }) {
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

Ground.propTypes = {
  color: PropTypes.string,
  groundLevel: PropTypes.number,
  groundSize: PropTypes.number,
};

export default Ground;
