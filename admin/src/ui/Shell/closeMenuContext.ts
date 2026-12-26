import { createContext } from 'react';

/** Closes the menu that covers the screen of a phone, once one of its links is followed. */
export const CloseMenuContext = createContext(() => {
  /* no menu to close outside the shell */
});
