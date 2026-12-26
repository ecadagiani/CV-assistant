import type { createStore } from 'jotai';

/** The Jotai store of the page, passed to the code that runs outside React. */
export type AppStore = ReturnType<typeof createStore>;
