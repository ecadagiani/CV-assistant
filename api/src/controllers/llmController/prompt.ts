import type { KnowledgeEntry } from './knowledgeSearch.ts';

import { getSetting } from '../settingController/index.ts';

/** Fills the template of the system prompt: the LLM_PROMPT setting, unless another one is given. */
export async function createPrompt(knowledges: KnowledgeEntry[], question: string, template?: string): Promise<string> {
  const now = new Date();
  const promptTemplate = template ?? (await getSetting('LLM_PROMPT'));
  // a function gives each value as it is: in a plain string, `$&` or `$'` would copy a part of the prompt
  return promptTemplate
    .replace('{{datetime}}', () => `${now.toDateString()} ${now.toTimeString()}`)
    .replace('{{knowledges}}', () => knowledges.map(({ knowledgeText }) => knowledgeText).join('\n'))
    .replace('{{userQuestion}}', () => question);
}
