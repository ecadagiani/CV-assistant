import { getSetting } from '../../settingController/index.ts';

/**
 * Creates a prompt by replacing placeholders in the prompt template with provided knowledge matches and user question.
 *
 * @param knowledgesMatch - The knowledge matches, whose `knowledgeText` goes into the prompt.
 * @param userQuestion - The user's question to be included in the prompt.
 * @param promptTemplate - The template with placeholders for knowledges and user question; the `LLM_PROMPT`
 *   setting when empty.
 * @returns The generated prompt with the placeholders replaced.
 */
export async function createPrompt(
  knowledgesMatch: { knowledgeText?: unknown }[],
  userQuestion: string,
  promptTemplate: null | string = null,
): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty template asks for the setting too
  promptTemplate ||= await getSetting('LLM_PROMPT');
  const knowledges = knowledgesMatch.map((k) => k.knowledgeText).join('\n');
  let prompt = promptTemplate;
  if (promptTemplate.includes('{{knowledges}}')) {
    prompt = prompt.replace('{{knowledges}}', knowledges);
  }
  if (promptTemplate.includes('{{userQuestion}}')) {
    prompt = prompt.replace('{{userQuestion}}', userQuestion);
  }
  if (promptTemplate.includes('{{datetime}}')) {
    prompt = prompt.replace('{{datetime}}', `${new Date().toDateString()} ${new Date().toTimeString()}`);
  }
  return prompt;
}
