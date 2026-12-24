import { useStore } from 'jotai';
import { useEffect, useState } from 'react';

import { holdUndo, undoRestart, undoTimeLeft } from 'src/chat/connection/conversation';

export type UndoRestart = {
  /** Whether this component holds the time left to undo: what shows this time stops with it. */
  isUndoHeld: boolean;
  /**
   * Holds the time left to undo, or lets it go on: for the notice that offers the undo, while the visitor points at it
   * or has the focus in it. The time goes on by itself when the component leaves the page.
   */
  setUndoHeld: (isHeld: boolean) => void;
  /** Gives the page back as it was before the last restart. */
  undo: () => void;
  /** The time left to undo, in ms: for what shows it to start from there. */
  undoTimeLeft: () => number;
};

/** The offer to undo a restart: see `restart` of useConversationActions. */
export function useUndoRestart(): UndoRestart {
  const store = useStore();
  const [isUndoHeld, setUndoHeld] = useState(false);

  useEffect(
    function holdTimeToUndo() {
      return isUndoHeld ? holdUndo() : undefined;
    },
    [isUndoHeld],
  );

  return {
    isUndoHeld,
    setUndoHeld,
    undo: () => {
      // the notice goes away, and the browser does not always tell that the pointer or the focus left it
      setUndoHeld(false);
      undoRestart(store);
    },
    undoTimeLeft,
  };
}
