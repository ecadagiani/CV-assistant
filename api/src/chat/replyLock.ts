/**
 * The LLM may take longer than this to start (LLM_TIMEOUT), but after 8 seconds without a sign of the server, the page
 * lets the visitor write again (SERVER_SILENCE_DELAY of the client): a lock still held then would drop their message
 * without a word.
 */
const LOCK_DURATION_MS = 6000;

type ReplyLock = { expiresAt: number };

/** The answer being prepared for each user, which the tests read and reset. */
export const replyLocks = new Map<string, ReplyLock>();

/**
 * One answer at a time: takes the lock of a user until its answer starts, or for 6 seconds. Returns the function that
 * releases it, or undefined when another answer holds it.
 */
export function takeReplyLock(userId: string): (() => void) | undefined {
  const current = replyLocks.get(userId);
  if (current && Date.now() < current.expiresAt) return undefined;

  const lock = { expiresAt: Date.now() + LOCK_DURATION_MS };
  replyLocks.set(userId, lock);
  return () => {
    // once expired, the lock may have gone to a later message, which keeps it
    if (replyLocks.get(userId) === lock) replyLocks.delete(userId);
  };
}
