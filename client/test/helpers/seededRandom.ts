/** Random numbers that are the same at each run: a test that fails can be played again. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    // a linear congruential generator, with the numbers of Numerical Recipes
    state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return state / 2 ** 32;
  };
}
