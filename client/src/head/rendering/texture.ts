/** A texture with or without a third dimension, empty, never repeated. */
export function createTexture(
  gl: WebGL2RenderingContext,
  format: GLenum,
  [width, height, depth]: readonly [width: number, height: number, depth?: number],
  filter: GLenum = gl.NEAREST,
): WebGLTexture {
  const target = depth === undefined ? gl.TEXTURE_2D : gl.TEXTURE_3D;
  const texture = gl.createTexture();
  gl.bindTexture(target, texture);
  if (depth === undefined) gl.texStorage2D(target, 1, format, width, height);
  else gl.texStorage3D(target, 1, format, width, height, depth);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) {
    gl.texParameteri(target, axis, gl.CLAMP_TO_EDGE);
  }
  return texture;
}
