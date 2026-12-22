import { useSocket } from 'src/chat/socket/useSocket';

export type Restart = {
  /** Whether the previous conversation can still come back. */
  isUndoable: boolean;
  /** Empties the page, then opens a new conversation of the same visitor. */
  restart: () => void;
  undo: () => void;
};

export function useRestart(): Restart {
  const { reset } = useSocket();
  return { isUndoable: false, restart: reset, undo: () => undefined };
}
