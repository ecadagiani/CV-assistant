import type { JokeData } from '../../src/resourceShapes.ts';

// Joke images shape: see src/controllers/responsesController/layouts/joke/index.ts
const JOKES_DATA: Record<string, JokeData> = {
  placeholder_joke: {
    messageBefore: 'present_meme',
    src: 'placeholder.png',
    alt: 'A placeholder image standing in for a programming joke',
    height: 1,
    width: 1,
  },
};

export default JOKES_DATA;
