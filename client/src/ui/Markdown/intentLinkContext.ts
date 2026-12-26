import { createContext, useContext } from 'react';

/** Sends the input of an intent link that was pressed, or only writes it in the field when autoSend is false. */
export type IntentLinkHandler = (link: { autoSend: boolean; input: string; payload?: string | undefined }) => void;

/** Null turns the intent links off: they are then plain text. */
export const IntentLinkContext = createContext<IntentLinkHandler | null | undefined>(undefined);

export function useIntentLinkHandler(): IntentLinkHandler | null {
  const handler = useContext(IntentLinkContext);
  if (handler === undefined) throw new Error('useIntentLinkHandler must be used within IntentLinkContext');
  return handler;
}
