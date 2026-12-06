import axios from 'axios';

import { ORIGIN_QUERY_MAX_LENGTH } from 'src/constants';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

api.postStart = async ({ allConversations, conversationId, language, origin, userId }, cancelToken = undefined) =>
  api.post(
    '/api/start',
    {
      allConversations,
      conversationId,
      language,
      origin: (typeof origin === 'string' ? origin : '').trim().slice(0, ORIGIN_QUERY_MAX_LENGTH),
      userId,
    },
    { cancelToken },
  );

export default api;
