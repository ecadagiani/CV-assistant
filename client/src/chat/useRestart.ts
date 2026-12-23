import { useAtomValue, useStore } from 'jotai';
import { useEffect, useState } from 'react';

import { holdUndo, restartConversation, undoRestart, undoTimeLeft } from 'src/chat/socket/conversation';
import { undoableConversationState } from 'src/store/conversation';

export type Restart = {
  /**
   * Whether the conversation that the last restart took away can still come back: for UNDO_DURATION ms, not counted
   * while setUndoHeld holds them. It stays true when a second restart starts this time again: undoableConversationState
   * changes with each one.
   */
  isUndoable: boolean;
  /** Whether this component holds the time left to undo: what shows this time stops with it. */
  isUndoHeld: boolean;
  /** Empties the page, then opens a new conversation of the same visitor. */
  restart: () => void;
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

export function useRestart(): Restart {
  const store = useStore();
  const isUndoable = useAtomValue(undoableConversationState) !== null;
  const [isUndoHeld, setUndoHeld] = useState(false);

  useEffect(
    function holdTimeToUndo() {
      return isUndoHeld ? holdUndo() : undefined;
    },
    [isUndoHeld],
  );

  return {
    isUndoable,
    isUndoHeld,
    restart: () => {
      restartConversation(store);
    },
    setUndoHeld,
    undo: () => {
      // the notice goes away, and the browser does not always tell that the pointer or the focus left it
      setUndoHeld(false);
      undoRestart(store);
    },
    undoTimeLeft,
  };
}
