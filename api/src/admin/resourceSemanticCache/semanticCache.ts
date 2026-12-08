import type { BoxProps } from '@adminjs/design-system';
import type { ResourceWithOptions } from 'adminjs';

import {
  getNearestSemanticCache,
  reEmbedAllSemanticCache,
  updateSemanticCacheEmbedding,
} from '../../controllers/llmController/semanticCache/index.ts';
import SemanticCacheModel from '../../models/semanticCache/index.ts';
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

const SemanticCacheResource: ResourceWithOptions = {
  resource: SemanticCacheModel,
  options: {
    navigation: {
      name: 'LLM',
      icon: 'Codesandbox',
    },
    sort: {
      sortBy: 'createdAt',
      direction: 'desc',
    },
    listProperties: ['question', 'responseExample', 'isVerified', 'shouldUseCache', 'createdAt', 'updatedAt'],
    filterProperties: [
      '_id',
      'isVerified',
      'shouldUseCache',
      'question',
      'prompt',
      'responses',
      'model',
      'createdAt',
      'updatedAt',
    ],
    editProperties: ['isVerified', 'shouldUseCache', 'question', 'responses', 'queries'],
    actions: {
      new: {
        isAccessible: false,
        isVisible: false,
      },
      getNearest: {
        actionType: 'record',
        handler: async (_request, _response, context) => {
          // get nearest caches
          const { record, currentAdmin } = context;
          if (!record) throw new TypeError('getNearest is a record action');
          const { nearest, totalTokens } = await getNearestSemanticCache(
            // The params of a record: AdminJS types them as any
            record.params['question'] as string,
            6,
          );
          return {
            record: record.toJSON(currentAdmin),
            nearest: nearest.filter((item) => item._id.toString() !== String(record.params['_id'])),
            totalTokens,
          };
        },
      },
      reEmbed: {
        actionType: 'resource',
        component: false,
        icon: 'Package', // https://feathericons.com/
        guard:
          'Be careful this will re-embed all semanticCache ! And will cost some money (~0.13$ for 100 000 questions). Are you sure?',
        handler: () => {
          void logInfo({ withStdOut: true }, 'Re-embedding the semantic caches');
          reEmbedAllSemanticCache()
            .then((totalTokens) => {
              void logInfo({ withStdOut: true }, `Re-embedding semanticCache done, totalTokens=${String(totalTokens)}`);
            })
            .catch((error: unknown) => logError({ withStdOut: true }, 'Re-embedding semanticCache error:', error));
          return { success: true, msg: 'running' };
        },
      },
      edit: {
        before: [
          async (request) => {
            // The fields of the edit form: AdminJS types them as any
            const payload = request.payload as { _id: string; question: string } | undefined;
            // update embedding if question is changed
            if (request.method === 'post' && payload) {
              const preSemanticCache = await SemanticCacheModel.findById(payload._id);
              if (preSemanticCache && preSemanticCache.question !== payload.question) {
                await updateSemanticCacheEmbedding(preSemanticCache._id.toString(), payload.question);
              }
            }
            return request;
          },
        ],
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
          [
            categoryStyle,
            [
              ['model', { width: 1 / 4 }],
              ['modelSize', { width: 1 / 4 }],
              ['isVerified', { width: 1 / 4 }],
              ['shouldUseCache', { width: 1 / 4 }],
            ],
          ],
          [
            categoryStyle,
            [
              ['question', { width: 1 / 2 }],
              ['responses', { width: 1 / 2 }],
            ],
          ],
          [
            ['@H4', { children: 'Prompt' }],
            [{ ...categoryStyle, flexDirection: 'column' }, [['prompt']]],
          ],
          [
            ['@H4', { children: 'Queries' }],
            [{ ...categoryStyle, flexDirection: 'column' }, [['queries']]],
          ],
          [
            ['@H4', { children: 'Debug Nearests' }],
            [{ ...categoryStyle, flexDirection: 'column' }, [['nearests']]],
          ],
          [['@H3', { children: 'JSON' }], ['jsonDocument']],
        ],
      },
    },
    properties: {
      _id: {
        isTitle: true,
      },
      'responses.response': {
        type: 'textarea',
      },
      responseExample: {
        type: 'string',
        components: {
          list: Components.SemanticCacheListResponseExample,
        },
      },
      prompt: {
        type: 'textarea',
      },
      nearests: {
        type: 'mixed',
        components: {
          show: Components.SemanticCacheNearest,
        },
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

export default SemanticCacheResource;
