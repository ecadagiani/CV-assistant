export const float32Buffer = (arr: number[]): Buffer => {
  const floatArray = new Float32Array(arr);
  const buffer = Buffer.from(floatArray.buffer);
  return buffer;
};
