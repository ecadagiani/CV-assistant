import type { AxiosResponse, CancelToken } from 'axios';

import axios from 'axios';

import type { StartRequest } from '@cv-assistant/contract/payloads.ts';

import { ORIGIN_QUERY_MAX_LENGTH } from 'src/constants';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

const api = Object.assign(client, {
  /** Calls /api/start. Its answer is not validated here: see parseStartResponse. */
  postStart: async (
    { allConversations, conversationId, language, origin, userId }: StartRequest,
    cancelToken?: CancelToken,
  ): Promise<AxiosResponse<unknown>> =>
    client.post(
      '/api/start',
      {
        allConversations,
        conversationId,
        language,
        origin: (typeof origin === 'string' ? origin : '').trim().slice(0, ORIGIN_QUERY_MAX_LENGTH),
        userId,
      } satisfies StartRequest,
      { ...(cancelToken && { cancelToken }) },
    ),
});

export default api;
