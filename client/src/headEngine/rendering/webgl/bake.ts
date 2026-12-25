/** Turns the mesh into textures, once: a frame needs the distance from a point to the head, not the mesh itself. */
import type { Table } from '../../mesh/meshTables';

import { buildMeshTables } from '../../mesh/meshTables';
import { createPass } from './pass';
import { FIELD, SHADERS } from './shaders';
import { createTexture } from './texture';
import { waitUntil } from './waitUntil';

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

/** Fills 3D textures of the size of the field, slice by slice. A shader can write in several of them at once. */
function drawSlices(
  gl: WebGL2RenderingContext,
  textures: readonly WebGLTexture[],
  drawSlice: (slice: number) => void,
): void {
  const [width, height, depth] = FIELD.size;
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.viewport(0, 0, width, height);
  gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  for (let slice = 0; slice < depth; slice++) {
    textures.forEach((texture, i) => {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, texture, 0, slice);
    });
    drawSlice(slice);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(framebuffer);
}

/** Waits for the graphics card to draw the textures: otherwise the first frame would wait for it, and the page too. */
async function waitForDrawing(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return; // the context is lost
  gl.flush();
  await waitUntil(() => gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.UNSIGNALED);
  gl.deleteSync(fence);
}

/** Null when a shader is refused, or when the graphics card cannot render to float textures. */
export async function bakeHead(gl: WebGL2RenderingContext): Promise<BakedHead | null> {
  const canRenderFloats = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  if (!canRenderFloats) return null;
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

  drawSlices(gl, [distances, facetIds], (slice) => {
    distancePass.draw(
      { uHeadTriangleCount: mesh.headTriangleCount, uSlice: slice, uTriangleCount: mesh.triangleCount },
      { uTriangles: triangles },
    );
  });
  drawSlices(gl, [field], (slice) => {
    occlusionPass.draw({ uSlice: slice }, { uDistances: distances });
  });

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
