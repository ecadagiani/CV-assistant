import type { createStore } from 'jotai';

/** The Jotai store of the page, for the code that runs outside React, such as the socket handlers. */
export type AppStore = ReturnType<typeof createStore>;
