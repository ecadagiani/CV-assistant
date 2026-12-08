import { createContext, useContext } from 'react';

/** What a click on an intent link asks: send its input, or put it in the chat input when autoSend is false. */
export type IntentLinkHandler = (link: { autoSend: boolean; input: string; payload?: string | undefined }) => void;

export const IntentLinkContext = createContext<IntentLinkHandler | null>(null);

/**
 * Reads the handler of the clicks on intent links.
 * @returns the handler that IntentLinkContext gives
 */
export function useIntentLinkHandler(): IntentLinkHandler {
  const handler = useContext(IntentLinkContext);
  if (!handler) throw new Error('useIntentLinkHandler must be used within IntentLinkContext');
  return handler;
}
