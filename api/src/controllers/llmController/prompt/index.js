import { getSetting } from '../../settingController/index.js';

/**
 * Creates a prompt by replacing placeholders in the prompt template with provided knowledge matches and user question.
 *
 * @param {Array} knowledgesMatch - An array of objects containing knowledge matches.
 * @param {string} knowledgesMatch[].knowledgeText - The knowledge text to be included in the prompt.
 * @param {string} userQuestion - The user's question to be included in the prompt.
 * @param {string} [promptTemplate=LLM_PROMPT] - The template for the prompt with placeholders for knowledges and user question.
 * @returns {Promise<string>} The generated prompt with the placeholders replaced.
 */
export async function createPrompt(knowledgesMatch, userQuestion, promptTemplate = null) {
  const LLM_PROMPT = await getSetting('LLM_PROMPT');
  if (!promptTemplate) {
    promptTemplate = LLM_PROMPT;
  }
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
