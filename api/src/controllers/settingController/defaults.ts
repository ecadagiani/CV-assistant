import { DEFAULT_PROMPT } from './defaultPrompt.ts';

/** Inserted at startup when the database lacks their key: a change here does not reach an existing database. */
export const DEFAULT_SETTINGS = [
  { description: 'Timeout for Dialogflow API requests in milliseconds', key: 'DIALOGFLOW_TIMEOUT', value: 5000 },
  { description: 'Maximum length of a question typed in the chat', key: 'USER_TEXT_INTENT_MAX_LENGTH', value: 256 },
  {
    description:
      'Maximum length of the name and of the email address in the contact form, and of its message in the history that the LLM reads',
    key: 'USER_TEXT_MAX_LENGTH',
    value: 256,
  },
  {
    description: 'Maximum length of the message in the contact form',
    key: 'USER_CONTACT_BODY_MAX_LENGTH',
    value: 8192,
  },
  {
    description:
      'Time since the last message, in milliseconds, after which the visitor gets the "long time no see" greeting',
    key: 'NO_SEE_DURATION',
    value: 1000 * 60 * 60 * 12,
  },
  {
    description: 'Time without an answer, in milliseconds, before the waiting message is sent',
    key: 'WAITING_MESSAGE_TIMEOUT',
    value: 3000,
  },
  {
    description: 'Timeout for language detection (Google Translate) in milliseconds',
    key: 'DETECT_LANGUAGE_TIMEOUT',
    value: 1000,
  },
  {
    description: 'Maximum number of characters to use for language detection in google translate',
    key: 'DETECT_LANGUAGE_MAX_CHAR',
    value: 40,
  },
  { description: 'Maximum length of origin query params', key: 'ORIGIN_QUERY_MAX_LENGTH', value: 256 },
  {
    description:
      'Embedding model, as provider:model with provider openai or openrouter. Each model has its own Redis index: saving a new value of this setting in the admin fills it (so does the Reindex action of the knowledge entries). LLM_SEMANTIC_CACHE_MAX_DISTANCE and LLM_KNOWLEDGE_MAX_DISTANCE depend on the model.',
    key: 'LLM_EMBEDDING_MODEL',
    value: 'openai:text-embedding-3-large',
  },
  { description: 'Dimension of the vectors of LLM_EMBEDDING_MODEL', key: 'LLM_EMBEDDING_SIZE', value: 3072 },
  {
    description:
      'Slim chat model, as provider:model with provider openai, anthropic or openrouter (e.g. anthropic:claude-haiku-5-5, openrouter:qwen/qwen3-32b)',
    key: 'LLM_SLIM_MODEL',
    value: 'openai:gpt-6-luna',
  },
  {
    description: 'Large chat model, as provider:model with provider openai, anthropic or openrouter',
    key: 'LLM_LARGE_MODEL',
    value: 'openai:gpt-6.2-sol',
  },
  {
    description:
      'Reasoning effort of the chat models: none, minimal, low, medium, high, xhigh or max; empty for the default of the provider. Sent to both chat models: leave it empty when one of them does not reason, OpenAI refuses it for those models. Anthropic takes low to max (none and minimal become low). A lower effort answers sooner (see LLM_TIMEOUT).',
    key: 'LLM_REASONING_EFFORT',
    value: '',
  },
  {
    description:
      'Timeout for the LLM in milliseconds: the longest wait for the first text of its answer, tool calls included (see LLM_TOOL_ROUNDS_MAX).',
    key: 'LLM_TIMEOUT',
    value: 10000,
  },
  {
    description: 'Maximum number of previous messages to include in the prompt',
    key: 'LLM_PREVIOUS_MESSAGES_MAX',
    value: 5,
  },
  {
    description:
      'How many of the LLM_PREVIOUS_MESSAGES_MAX previous messages are summarized, the oldest ones. The others, the most recent, never are: in a conversation with fewer messages, fewer are summarized.',
    key: 'LLM_PREVIOUS_MESSAGES_SUMMARIZED',
    value: 2,
  },
  {
    description: 'Maximum length of summarized previous messages',
    key: 'LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH',
    value: 512,
  },
  { description: 'Maximum length of previous messages', key: 'LLM_PREVIOUS_MESSAGE_MAX_LENGTH', value: 1024 },
  {
    description:
      'Maximum semantic distance for cache hits, a squared L2 distance between embeddings: retune it after changing LLM_EMBEDDING_MODEL',
    key: 'LLM_SEMANTIC_CACHE_MAX_DISTANCE',
    value: 0.19,
  },
  {
    description:
      'Maximum number of knowledge entries retrieved for the question to include in the prompt, the closest within LLM_KNOWLEDGE_MAX_DISTANCE. LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX adds those of the previous answers.',
    key: 'LLM_KNOWLEDGE_COUNT',
    value: 30,
  },
  // 1.6 was measured with openai:text-embedding-3-large: it keeps every useful entry and drops most entries for a
  // small talk question. Measure it again when the default LLM_EMBEDDING_MODEL changes.
  {
    description:
      'Maximum semantic distance of a knowledge entry to the question to include it in the prompt. It is a squared L2 distance between embeddings, like LLM_SEMANTIC_CACHE_MAX_DISTANCE: retune it after changing LLM_EMBEDDING_MODEL. A lower value is stricter. To choose one, read the distance of each entry that GET /api/llm/response returns for typical questions. 0 turns the filter off: the LLM_KNOWLEDGE_COUNT closest entries are included, however far.',
    key: 'LLM_KNOWLEDGE_MAX_DISTANCE',
    value: 1.6,
  },
  {
    description:
      'Number of previous LLM answers of the conversation whose knowledge entries are added to the prompt, after those of the question, so that the LLM can go on with a subject and does not take back an earlier answer. An answer without any knowledge entry does not count. 0 adds none.',
    key: 'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX',
    value: 3,
  },
  {
    description:
      'Maximum number of knowledge entries that each of the LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX previous answers adds to the prompt, the closest to its own question. An entry already in the prompt is not repeated. 0 adds none.',
    key: 'LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER',
    value: 10,
  },
  {
    description:
      'Maximum number of times the LLM is asked again, in one answer, with what its tools found (such as a search in the knowledge base) or because it has written no text yet. Each time costs a request and delays the answer (see LLM_TIMEOUT). 0 removes the tools that find something for the LLM, not those that add something to the answer. Beyond this number, an answer still without text gets one last request, without any tool.',
    key: 'LLM_TOOL_ROUNDS_MAX',
    value: 1,
  },
  {
    description:
      'Maximum number of knowledge entries that a search of the LLM in the knowledge base returns, the closest to its query within LLM_KNOWLEDGE_MAX_DISTANCE. Those already in the prompt are left out of them.',
    key: 'LLM_KNOWLEDGE_SEARCH_COUNT',
    value: 10,
  },
  {
    description:
      'Answers of the large model that each visitor gets in a month. The count starts again in a new month, once 15 days have passed since the last answer.',
    key: 'LLM_LARGE_MODEL_USER_LIMIT',
    value: 5,
  },
  {
    description:
      'Answers of the slim model that each visitor gets in a month, once those of the large model are used (see LLM_LARGE_MODEL_USER_LIMIT)',
    key: 'LLM_SLIM_MODEL_USER_LIMIT',
    value: 15,
  },
  {
    description:
      'The fewest answers of the large model that a new visitor gets when the budget of the month runs short (see LLM_LARGE_MODEL_GLOBAL_LIMIT), until it is spent',
    key: 'LLM_LARGE_MODEL_USER_MIN',
    value: 2,
  },
  {
    description:
      'The fewest answers of the slim model that a new visitor gets when the budget of the month runs short (see LLM_SLIM_MODEL_GLOBAL_LIMIT), until it is spent',
    key: 'LLM_SLIM_MODEL_USER_MIN',
    value: 2,
  },
  {
    description:
      'Budget of the month: the answers of the large model for all the visitors together. When what is left would not last until the end of the month, each new visitor gets fewer answers, then none.',
    key: 'LLM_LARGE_MODEL_GLOBAL_LIMIT',
    value: 1000,
  },
  {
    description:
      'Budget of the month: the answers of the slim model for all the visitors together. When what is left would not last until the end of the month, each new visitor gets fewer answers, then none.',
    key: 'LLM_SLIM_MODEL_GLOBAL_LIMIT',
    value: 6000,
  },
  // on average, a message costs 1300 input tokens (96.3%) and 50 output tokens (3.7%)
  {
    description: 'Price ($) for 1M tokens for large LLM model. Price=inputPrice*0.963 + outputPrice*0.037',
    key: 'PRICE_LLM_LARGE_MODEL_M_TOKEN',
    value: 3.75 * 0.963 + 15 * 0.037,
  },
  {
    description: 'Price ($) for 1M tokens for slim LLM model. Price=inputPrice*0.963 + outputPrice*0.037',
    key: 'PRICE_LLM_SLIM_MODEL_M_TOKEN',
    value: 0.3 * 0.963 + 1.2 * 0.037,
  },
  { description: 'Price ($) for 1M tokens for embedding', key: 'PRICE_LLM_EMBEDDING_M_TOKEN', value: 0.13 },
  { description: 'Price ($) for 1 intent request', key: 'PRICE_INTENT_REQUEST', value: 0.002 },

  { description: 'LLM prompt', key: 'LLM_PROMPT', value: DEFAULT_PROMPT },
] as const satisfies readonly { description: string; key: string; value: number | string }[];

export type SettingKey = (typeof DEFAULT_SETTINGS)[number]['key'];

type Widen<Value> = Value extends number ? number : string;

/** The type of a setting is the one of its default value. */
export type SettingValue<Key extends SettingKey> = Widen<
  Extract<(typeof DEFAULT_SETTINGS)[number], { key: Key }>['value']
>;

/** Undefined for a setting that was added in the admin. */
export function getDefaultValue(key: string): number | string | undefined {
  return DEFAULT_SETTINGS.find((setting) => setting.key === key)?.value;
}
