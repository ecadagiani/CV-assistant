/** A graphics context without a graphics card: each function answers with an empty object, except those of the test. */
export const fakeGl = (members: Partial<Record<keyof WebGL2RenderingContext, unknown>> = {}): WebGL2RenderingContext =>
  new Proxy(members as WebGL2RenderingContext, {
    get: (gl, name) => (name in gl ? (Reflect.get(gl, name) as unknown) : () => ({})),
  });
