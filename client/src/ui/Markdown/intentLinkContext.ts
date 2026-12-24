import { createContext, useContext } from 'react';

/** What a press on an intent link asks: to send its input, or only to write it in the field when autoSend is false. */
export type IntentLinkHandler = (link: { autoSend: boolean; input: string; payload?: string | undefined }) => void;

/** Null turns the intent links off: they are then plain text. */
export const IntentLinkContext = createContext<IntentLinkHandler | null | undefined>(undefined);

export function useIntentLinkHandler(): IntentLinkHandler | null {
  const handler = useContext(IntentLinkContext);
  if (handler === undefined) throw new Error('useIntentLinkHandler must be used within IntentLinkContext');
  return handler;
}
