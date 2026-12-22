/**
 * Reads the arguments that a model wrote for a tool. No text at all is the empty input of a tool without parameter.
 *
 * @returns The parsed value, or undefined when the text is not valid JSON: every schema of a tool refuses it.
 */
export function parseToolInput(json: string): unknown {
  if (json.trim() === '') return {};
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}
