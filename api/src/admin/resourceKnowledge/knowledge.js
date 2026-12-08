import { updateKnowledgeEmbedding } from '../../controllers/llmController/knowledge/index.ts';
import { reindexEmbeddings } from '../../controllers/llmController/reindex/index.ts';
import KnowledgeModel from '../../models/knowledge/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';
import { Components } from '../components.js';

const categoryStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  flex: true,
  borderBottom: '1px solid #e0e0e0',
  marginBottom: 40,
  paddingBottom: 20,
};

const KnowledgeResource = {
  id: 'Knowledge',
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
          async (request, context) => {
            if (request?.notice?.type === 'success') {
              const totalTokens = await updateKnowledgeEmbedding(
                request.record.id,
                request.record.params.key,
                request.record.params.text,
              );
              logInfo(
                { withStdOut: true },
                `New knowledge created, key=${request.record.params.key}, totalTokens=${totalTokens}`,
              );
            }
            return request;
          },
        ],
      },
      edit: {
        before: [
          async (request, context) => {
            if (request.method === 'post') {
              const preKnowledge = await KnowledgeModel.findById(request.payload._id);
              if (
                preKnowledge &&
                (preKnowledge.key !== request.payload.key || preKnowledge.text !== request.payload.text)
              ) {
                const totalTokens = await updateKnowledgeEmbedding(
                  request.payload._id,
                  request.payload.key,
                  request.payload.text,
                );
                logInfo(
                  { withStdOut: true },
                  `Knowledge updated, key=${request.payload.key}, totalTokens=${totalTokens}`,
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
        handler: async (request, response, context) => {
          logInfo({ withStdOut: true }, 'Reindexing the embeddings');
          reindexEmbeddings()
            .then((tokens) => logInfo({ withStdOut: true }, 'Embeddings reindexed', tokens))
            .catch((error) => logError({ withStdOut: true }, 'Embeddings reindex error:', error));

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
