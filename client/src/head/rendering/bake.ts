/** Turns the mesh into textures, once: the frames ask how far a point is from the head, never the mesh itself. */
import type { Table } from '../mesh/meshTables.ts';

import { buildMeshTables } from '../mesh/meshTables.ts';
import { createPass } from './pass.ts';
import { FIELD, SHADERS } from './shaderSource.ts';
import { createTexture } from './texture.ts';
import { waitUntil } from './waitUntil.ts';

type BakedHead = {
  dispose: () => void;
  /** The nearest facet of each point of the field. */
  facetIds: WebGLTexture;
  /** The normal and the kind of each facet. */
  facets: WebGLTexture;
  /** The distance to the surface of the head, and how much of the sky it sees there. */
  field: WebGLTexture;
};

function createTable(gl: WebGL2RenderingContext, { data, height, width }: Table): WebGLTexture {
  const texture = createTexture(gl, gl.RGBA32F, [width, height]);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.FLOAT, data);
  return texture;
}

/** The next image would wait for the end of the drawing, and stop the page with it. */
async function waitForDrawing(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return; // the context is lost
  gl.flush();
  await waitUntil(() => gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.UNSIGNALED);
  gl.deleteSync(fence);
}

/** Null when a shader is refused, or when the graphics card cannot draw into decimal numbers. */
export async function bakeHead(gl: WebGL2RenderingContext): Promise<BakedHead | null> {
  const canDrawDecimals = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  if (!canDrawDecimals) return null;
  const [distancePass, occlusionPass] = await Promise.all([
    createPass(gl, SHADERS.distance),
    createPass(gl, SHADERS.occlusion),
  ]);
  if (!distancePass || !occlusionPass) return null;

  const mesh = buildMeshTables();
  const triangles = createTable(gl, mesh.triangles);
  const facets = createTable(gl, mesh.facets);
  const distances = createTexture(gl, gl.RGBA16F, FIELD.size, gl.LINEAR);
  const field = createTexture(gl, gl.RGBA16F, FIELD.size, gl.LINEAR);
  const facetIds = createTexture(gl, gl.RGBA8, FIELD.size);

  const [width, height, depth] = FIELD.size;
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.viewport(0, 0, width, height);

  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  for (let slice = 0; slice < depth; slice++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, distances, 0, slice);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, facetIds, 0, slice);
    distancePass.draw(
      { uHeadTriangleCount: mesh.headTriangleCount, uSlice: slice, uTriangleCount: mesh.triangleCount },
      { uTriangles: triangles },
    );
  }

  gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, null, 0, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
  for (let slice = 0; slice < depth; slice++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, field, 0, slice);
    occlusionPass.draw({ uSlice: slice }, { uDistances: distances });
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(framebuffer);
  gl.deleteTexture(distances);
  gl.deleteTexture(triangles);
  distancePass.dispose();
  occlusionPass.dispose();
  await waitForDrawing(gl);

  return {
    dispose: () => {
      for (const texture of [facetIds, facets, field]) gl.deleteTexture(texture);
    },
    facetIds,
    facets,
    field,
  };
}
