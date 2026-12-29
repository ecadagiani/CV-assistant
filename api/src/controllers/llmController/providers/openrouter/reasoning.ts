import type { ChatAssistantMessage } from '@openrouter/sdk/models';

type ReasoningDetails = NonNullable<ChatAssistantMessage['reasoningDetails']>;

/** Whether two pieces of reasoning can belong to one block: a piece without id does not tell. */
function haveCompatibleIds(
  last: { id?: null | string | undefined },
  piece: { id?: null | string | undefined },
): boolean {
  return !last.id || !piece.id || last.id === piece.id;
}

/**
 * Adds the reasoning of a chunk to that of the turn, which has to go back as the model wrote it: the pieces of one
 * block become one entry again. A signature ends its block, and another id starts a new one. The index is not used:
 * OpenRouter's docs do not say how streamed pieces are indexed, and the pieces observed carried the same index.
 * Merging also saves prompt tokens: sent back in pieces, the reasoning of DeepSeek, Qwen and GLM counted 4 to 20% more
 * tokens than the model had written.
 */
export function addReasoningPieces(details: ReasoningDetails, pieces: ReasoningDetails): void {
  for (const piece of pieces) {
    const last = details.at(-1);
    if (
      piece.type === 'reasoning.text' &&
      last?.type === 'reasoning.text' &&
      !last.signature &&
      haveCompatibleIds(last, piece)
    ) {
      details[details.length - 1] = {
        ...last,
        ...(piece.id && { id: piece.id }),
        ...(piece.signature && { signature: piece.signature }),
        text: (last.text ?? '') + (piece.text ?? ''),
      };
    } else if (
      piece.type === 'reasoning.summary' &&
      last?.type === 'reasoning.summary' &&
      haveCompatibleIds(last, piece)
    ) {
      details[details.length - 1] = {
        ...last,
        ...(piece.id && { id: piece.id }),
        summary: last.summary + piece.summary,
      };
    } else {
      details.push(piece);
    }
  }
}
