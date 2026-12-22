import { createContext, useContext } from 'react';

/** What a click on an intent link asks: send its input, or put it in the chat input when autoSend is false. */
export type IntentLinkHandler = (link: { autoSend: boolean; input: string; payload?: string | undefined }) => void;

/** The handler of the clicks on intent links, or null when they are turned off: they then render as plain text. */
export const IntentLinkContext = createContext<IntentLinkHandler | null | undefined>(undefined);

/**
 * Reads the handler of the clicks on intent links.
 * @returns the handler that IntentLinkContext gives, or null when intent links are turned off
 */
export function useIntentLinkHandler(): IntentLinkHandler | null {
  const handler = useContext(IntentLinkContext);
  if (handler === undefined) throw new Error('useIntentLinkHandler must be used within IntentLinkContext');
  return handler;
}
