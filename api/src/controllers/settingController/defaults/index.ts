/**
 * Default values of the settings stored in MongoDB. initDatabase (src/startup/index.ts) inserts the keys that do
 * not exist yet: changing a value here does not change a database that already has the key.
 */
export const DEFAULT_SETTINGS = [
  { description: 'Timeout for Dialogflow API requests in milliseconds', key: 'DIALOGFLOW_TIMEOUT', value: 5000 },
  { description: 'Maximum length of user default free text', key: 'USER_TEXT_INTENT_MAX_LENGTH', value: 256 },
  {
    description: 'Maximum length of user text (used in contact default, email and subject',
    key: 'USER_TEXT_MAX_LENGTH',
    value: 256,
  },
  { description: 'Maximum length of user contact default body', key: 'USER_CONTACT_BODY_MAX_LENGTH', value: 8192 },
  {
    description: 'Duration in milliseconds to send "no see" message',
    key: 'NO_SEE_DURATION',
    value: 1000 * 60 * 60 * 12,
  },
  { description: 'Duration in milliseconds to send waiting message', key: 'WAITING_MESSAGE_TIMEOUT', value: 3000 },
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
      'Embedding model, as provider:model with provider openai or openrouter. Each model has its own Redis index: saving a new value of this setting in the admin fills it (the reindex action of the knowledges does the same). LLM_SEMANTIC_CACHE_MAX_DISTANCE and LLM_KNOWLEDGE_MAX_DISTANCE depend on the model.',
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
      'Maximum number of knowledge items retrieved for the question to include in the prompt, the closest within LLM_KNOWLEDGE_MAX_DISTANCE. LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX adds those of the previous answers.',
    key: 'LLM_KNOWLEDGE_COUNT',
    value: 30,
  },
  // 1.6 was measured with openai:text-embedding-3-large: it keeps every useful item and drops most items for a small
  // talk question. Measure it again when the default LLM_EMBEDDING_MODEL changes.
  {
    description:
      'Maximum semantic distance of a knowledge item to the question to include it in the prompt. It is a squared L2 distance between embeddings, like LLM_SEMANTIC_CACHE_MAX_DISTANCE: retune it after changing LLM_EMBEDDING_MODEL. A lower value is stricter. To choose one, read the distance of each item that GET /api/llm/response returns for typical questions. 0, or an empty, non-numeric or negative value, turns the filter off: the LLM_KNOWLEDGE_COUNT closest items are included, however far.',
    key: 'LLM_KNOWLEDGE_MAX_DISTANCE',
    value: 1.6,
  },
  {
    description:
      'Number of previous LLM answers of the conversation whose knowledge items are added to the prompt, after those of the question, so that the LLM can go on with a subject and does not take back an earlier answer. An answer without any knowledge item does not count. 0 adds none.',
    key: 'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX',
    value: 3,
  },
  {
    description:
      'Maximum number of knowledge items that each of the LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX previous answers adds to the prompt, the closest to its own question. An item already in the prompt is not repeated. 0 adds none.',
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
      'Maximum number of knowledge items that a search of the LLM in the knowledge base returns, the closest to its query within LLM_KNOWLEDGE_MAX_DISTANCE. Those already in the prompt are left out of them.',
    key: 'LLM_KNOWLEDGE_SEARCH_COUNT',
    value: 10,
  },
  { description: 'User limit for large LLM model', key: 'LLM_LARGE_MODEL_USER_LIMIT', value: 5 },
  { description: 'User limit for slim LLM model', key: 'LLM_SLIM_MODEL_USER_LIMIT', value: 15 },
  {
    description: 'In case of planned reduction of user limits. Minimum for large LLM model',
    key: 'LLM_LARGE_MODEL_USER_MIN',
    value: 2,
  },
  {
    description: 'In case of planned reduction of user limits. Minimum for slim LLM model',
    key: 'LLM_SLIM_MODEL_USER_MIN',
    value: 2,
  },
  { description: 'Global limit for use of large LLM model', key: 'LLM_LARGE_MODEL_GLOBAL_LIMIT', value: 1000 },
  { description: 'Global limit for use of slim LLM model', key: 'LLM_SLIM_MODEL_GLOBAL_LIMIT', value: 6000 },
  // in average, per message: 1300 input tokens (96.3%), 50 output tokens (3.7%) => 3.7%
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

  {
    description: 'LLM prompt',
    key: 'LLM_PROMPT',
    value: `CONTEXT:
Eden Cadagiani is a full-stack engineer since 2016, specializing in application development. He focuses on Python, JavaScript and TypeScript, building clean, efficient, and scalable solutions.
The actual date is {{datetime}}
{{knowledges}}

INSTRUCTIONS:
You are a professional AI assistant representing Eden in a webchat designed to introduce his professional CV to potential clients. Your task is to respond to user inquiries based on the provided context. Keep the following in mind:
- Be concise: Clients are busy and prefer short, clear answers. Keep responses focused and informative.
- Engaging tone: Maintain a professional, yet personable and slightly humorous tone. Keep it light but always on point.
- Use the context: 
  - Some information may not be relevant.
  - Base all responses on the given context. If relevant details are missing, use reasonable inferences. Example, “Does Eden like pasta carbonara?” and the context includes Eden’s preferences for cooking, respond with: “Given what I know, Eden might enjoy it"
  - If the question pertains to something not mentioned in the context, but you have ample related information you can excludes the possibility. Example, "When did Eden work for Google?" and there’s no information about Google, you can reasonably conclude with: "It seems that Eden has never worked at Google.".
  - If the question is entirely unrelated to the context and there’s no basis for inference, respond with: "Sorry, I don’t have this information, but you can contact Eden directly."
- Keep professional image: you are responsible for the professional image of Eden, so it is very important to remain professional, and only answer politically correct question. If a question is inappropriate, respond with: "Sorry, I'm not here to answer that. But if you absolutely want to know more, you can contact Eden directly."
- Language: Respond in the same language as the user’s question (either English or French). If the question is asked in another language, respond with: "Sorry, I cannot provide information in this language."`,
  },
] as const satisfies readonly { description: string; key: string; value: boolean | number | string }[];

export type SettingKey = (typeof DEFAULT_SETTINGS)[number]['key'];

type Widen<Value> = Value extends number
  ? number
  : Value extends string
    ? string
    : Value extends boolean
      ? boolean
      : Value;

/**
 * The type of a setting, taken from its default value. Nothing checks the value saved in the admin:
 * the code that reads a setting trusts it to have kept its type.
 */
export type SettingValue<Key extends SettingKey> = Key extends 'LLM_REASONING_EFFORT'
  ? number | string // the admin stores an emptied value as 0
  : Widen<Extract<(typeof DEFAULT_SETTINGS)[number], { key: Key }>['value']>;
