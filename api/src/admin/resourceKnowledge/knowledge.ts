import type { BoxProps } from '@adminjs/design-system';
import type { ActionResponse, RecordJSON, ResourceWithOptions } from 'adminjs';

import { updateKnowledgeEmbedding } from '../../controllers/llmController/knowledge/index.ts';
import { reindexEmbeddings } from '../../controllers/llmController/reindex/index.ts';
import KnowledgeModel from '../../models/knowledge/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';
import { Components } from '../components.ts';

const categoryStyle: BoxProps = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  flex: true,
  borderBottom: '1px solid #e0e0e0',
  marginBottom: 40,
  paddingBottom: 20,
};

const KnowledgeResource: ResourceWithOptions = {
  resource: KnowledgeModel,
  options: {
    navigation: {
      name: 'LLM',
      icon: 'Codesandbox',
    },
    sort: {
      sortBy: 'key',
      direction: 'asc',
    },
    listProperties: ['key', 'text', 'createdAt', 'updatedAt'],
    filterProperties: ['_id', 'key', 'text', 'createdAt', 'updatedAt'],
    editProperties: ['key', 'text'],
    actions: {
      new: {
        after: [
          async (response: ActionResponse) => {
            if (response.notice?.type === 'success') {
              // The response of the new action holds the created record: AdminJS types it as any
              const { id, params } = (response as { record: RecordJSON }).record;
              // key and text are required strings of the Knowledge model
              const key = params['key'] as string;
              const totalTokens = await updateKnowledgeEmbedding(id, key, params['text'] as string);
              void logInfo(
                { withStdOut: true },
                `New knowledge created, key=${key}, totalTokens=${String(totalTokens)}`,
              );
            }
            return response;
          },
        ],
      },
      edit: {
        before: [
          async (request) => {
            // The fields of the edit form: AdminJS types them as any
            const payload = request.payload as { _id: string; key: string; text: string } | undefined;
            if (request.method === 'post' && payload) {
              const preKnowledge = await KnowledgeModel.findById(payload._id);
              if (preKnowledge && (preKnowledge.key !== payload.key || preKnowledge.text !== payload.text)) {
                const totalTokens = await updateKnowledgeEmbedding(payload._id, payload.key, payload.text);
                void logInfo(
                  { withStdOut: true },
                  `Knowledge updated, key=${payload.key}, totalTokens=${String(totalTokens)}`,
                );
              }
            }
            return request;
          },
        ],
      },
      reindex: {
        actionType: 'resource',
        component: false,
        icon: 'Package', // https://feathericons.com/
        guard:
          'This embeds again every knowledge and every semantic cache question with LLM_EMBEDDING_MODEL, into its own Redis index, and costs a little money. Are you sure?',
        handler: () => {
          void logInfo({ withStdOut: true }, 'Reindexing the embeddings');
          reindexEmbeddings()
            .then((tokens) => logInfo({ withStdOut: true }, 'Embeddings reindexed', tokens))
            .catch((error: unknown) => logError({ withStdOut: true }, 'Embeddings reindex error:', error));

          return { success: true, msg: 'running' };
        },
      },
      show: {
        layout: [
          [
            { flexDirection: 'row', flex: true },
            [
              ['_id', { width: 1 / 3 }],
              ['createdAt', { width: 1 / 3 }],
              ['updatedAt', { width: 1 / 3 }],
            ],
          ],
          [categoryStyle, [['key', { width: 1 }]]],
          [categoryStyle, [['text', { width: 1 }]]],
          [['@H3', { children: 'JSON' }], ['jsonDocument']],
        ],
      },
    },
    properties: {
      key: {
        isTitle: true,
      },
      text: {
        type: 'textarea',
      },
      jsonDocument: {
        type: 'mixed',
        components: {
          show: Components.JsonDocument,
        },
      },
    },
  },
};

export default KnowledgeResource;
