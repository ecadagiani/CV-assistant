import { SHADERS } from './shaders';
import { waitUntil } from './waitUntil';

/** The value of each uniform, by its name. */
export type Values = Readonly<Record<string, number | readonly number[]>>;
type Textures = Readonly<Record<string, WebGLTexture>>;

/** A fragment shader that fills the current target. */
type Pass = {
  dispose: () => void;
  /** Throws when a value or a texture that the shader reads is missing. One that it does not read is ignored. */
  draw: (values: Values, textures: Textures) => void;
};

type Uniform = { location: null | WebGLUniformLocation; name: string; type: GLenum };

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): null | WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) return null; // the context is lost
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Null when the graphics driver refuses the shader, or when the context is lost. */
async function buildProgram(gl: WebGL2RenderingContext, fragmentSource: string): Promise<null | WebGLProgram> {
  const program = gl.createProgram();
  const shaders = [compile(gl, gl.VERTEX_SHADER, SHADERS.vertex), compile(gl, gl.FRAGMENT_SHADER, fragmentSource)];
  for (const shader of shaders) if (shader) gl.attachShader(program, shader);
  gl.linkProgram(program);
  // most browsers compile in the background, and tell when it is done: any other question would block the page
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel) await waitUntil(() => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) !== false);

  // null when the context was lost, even if the canvas has been given a new one since: no shader is to blame
  const isLinked = gl.getProgramParameter(program, gl.LINK_STATUS) as boolean | null;
  if (!isLinked) {
    if (isLinked === false) {
      const logs = shaders.map((shader) => shader && gl.getShaderInfoLog(shader));
      console.error('The head is drawn flat: a shader was refused.', gl.getProgramInfoLog(program), ...logs);
    }
    gl.deleteProgram(program);
    return null;
  }
  for (const shader of shaders) gl.deleteShader(shader);
  return program;
}

function uniformsOf(gl: WebGL2RenderingContext, program: WebGLProgram): Uniform[] {
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  return Array.from({ length: count }, (_, i) => gl.getActiveUniform(program, i))
    .filter((uniform) => uniform !== null)
    .map(({ name, type }) => ({ location: gl.getUniformLocation(program, name), name, type }));
}

function setNumber(gl: WebGL2RenderingContext, { location, type }: Uniform, value: number | readonly number[]): void {
  const list = typeof value === 'number' ? [value] : [...value];
  switch (type) {
    case gl.BOOL:
    case gl.INT:
      gl.uniform1iv(location, list);
      break;
    case gl.FLOAT:
      gl.uniform1fv(location, list);
      break;
    case gl.FLOAT_MAT3:
      gl.uniformMatrix3fv(location, false, list);
      break;
    case gl.FLOAT_VEC2:
      gl.uniform2fv(location, list);
      break;
    case gl.FLOAT_VEC3:
      gl.uniform3fv(location, list);
      break;
    case gl.FLOAT_VEC4:
      gl.uniform4fv(location, list);
      break;
    case gl.INT_VEC3:
      gl.uniform3iv(location, list);
      break;
  }
}

function given<T>(all: Readonly<Record<string, T>>, name: string): T {
  const value = all[name];
  if (value === undefined) throw new Error(`the shader needs ${name}`);
  return value;
}

/** Null when the shader cannot be used: `buildProgram` says why. */
export async function createPass(gl: WebGL2RenderingContext, fragmentSource: string): Promise<null | Pass> {
  const program = await buildProgram(gl, fragmentSource);
  if (!program) return null;
  const uniforms = uniformsOf(gl, program);
  const samplers = uniforms.filter(({ type }) => type === gl.SAMPLER_2D || type === gl.SAMPLER_3D);
  const numbers = uniforms.filter((uniform) => !samplers.includes(uniform));

  return {
    dispose: () => {
      gl.deleteProgram(program);
    },
    draw: (values, textures) => {
      gl.useProgram(program);
      for (const uniform of numbers) setNumber(gl, uniform, given(values, uniform.name));
      samplers.forEach(({ location, name, type }, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, given(textures, name));
        gl.uniform1i(location, unit);
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3); // one triangle that covers the target: see the vertex shader
    },
  };
}
