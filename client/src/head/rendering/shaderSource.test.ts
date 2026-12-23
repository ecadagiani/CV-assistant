import { describe, expect, it } from 'vitest';

import { SHADERS } from './shaderSource.ts';

describe.each(Object.entries(SHADERS))('the %s shader', (_, source) => {
  it('starts with its version: a shader is refused with anything before it', () => {
    expect(source.startsWith('#version 300 es\n')).toBe(true);
    expect(source.match(/#version/g)).toHaveLength(1);
  });

  it('writes its decimal numbers as GLSL wants them', () => {
    const constants = source.split('\n').filter((line) => /^const (?:float|vec3|mat3) /.test(line));
    const numbers = constants
      .flatMap((line) => (line.split(' = ')[1] ?? '').split(/[(),; ]+/))
      .filter((word) => /^-?\d/.test(word));

    expect(numbers.filter((number) => !/[.e]/.test(number))).toStrictEqual([]);
  });

  it('has one main', () => {
    expect(source.match(/void main\(\)/g)).toHaveLength(1);
  });
});
