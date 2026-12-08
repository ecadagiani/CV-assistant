type Nested = Record<string, unknown>;

/**
 * Rebuilds the nested object that a flat one describes with dotted keys: `{ 'a.0.b': 1 }` gives `{ a: [{ b: 1 }] }`.
 */
export function restructureObject(obj: Nested): Nested {
  const result: Nested = {};

  Object.keys(obj).forEach((key) => {
    if (key.includes('.')) {
      const parts = key.split('.');
      let target = result;

      for (const [i, part] of parts.entries()) {
        const nextPart = parts[i + 1];

        if (nextPart === undefined) {
          // if we are at end of the path, assign the value to the target
          // THIS UPDATE result, because reference
          target[part] = obj[key];
        } else {
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- a falsy value (0, '') is replaced too
          if (!target[part]) {
            // an array when the next part is an index
            target[part] = /^\d+$/.test(nextPart) ? [] : {};
          }
          // add a new level to the target; an array takes its indexes as keys, like an object
          target = target[part] as Nested;
        }
      }
    } else {
      result[key] = obj[key];
    }
  });

  return result;
}

export default restructureObject;
