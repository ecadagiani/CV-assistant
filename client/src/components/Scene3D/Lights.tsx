/* eslint-disable react/no-unknown-property */

function Lights({ color = '#fff' }: { color?: string | undefined }) {
  return (
    <>
      <ambientLight color={color} intensity={0.5} />
      <hemisphereLight color={color} intensity={0.2} />
      <spotLight
        angle={1}
        castShadow
        color={color}
        intensity={8}
        penumbra={1}
        position={[8, 8, 10]}
        shadow-mapSize={[512, 512]}
      />
    </>
  );
}

export default Lights;
