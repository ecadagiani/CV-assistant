import { reindexEmbeddings } from '../../controllers/llmController/reindex/index.ts';
import { clearSettingsCache } from '../../controllers/settingController/index.ts';
import SettingModel from '../../models/setting/index.ts';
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

// the embedding settings name the Redis index of the vectors: a change fills the index of the new model
const EMBEDDING_SETTING_KEYS = ['LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE'];

/**
 * After a change of a setting in AdminJS: empties the settings cache, so that the change applies at once, and fills
 * the Redis index of the embedding model when an embedding setting changed.
 */
async function afterSettingChange(response, request) {
  if (request.method !== 'post') {
    return response;
  }
  clearSettingsCache();
  if (EMBEDDING_SETTING_KEYS.includes(response.record?.params?.key)) {
    logInfo({ withStdOut: true }, 'Embedding setting changed: reindexing the embeddings');
    reindexEmbeddings()
      .then((tokens) => logInfo({ withStdOut: true }, 'Embeddings reindexed', tokens))
      .catch((error) => logError({ withStdOut: true }, 'Embeddings reindex error:', error));
  }
  return response;
}

function parseValue(value) {
  let parsedValue = value;
  try {
    parsedValue = JSON.parse(value);
  } catch (e) {
    if (!Number.isNaN(Number(value))) {
      parsedValue = Number(value);
    } else if (value.toLowerCase() === 'true' || value.toLowerCase() === 'false') {
      parsedValue = value.toLowerCase() === 'true';
    }
  }
  return parsedValue;
}

const SettingResource = {
  resource: SettingModel,
  options: {
    id: 'Settings',
    navigation: {
      name: 'Configuration',
      icon: 'Settings',
    },
    sort: {
      sortBy: 'key',
      direction: 'asc',
    },
    listProperties: ['key', 'value', 'description'],
    properties: {
      key: {
        isTitle: true,
      },
      description: {
        type: 'textarea',
      },
      value: {
        components: {
          list: Components.JsonProperties,
          show: Components.JsonProperties,
          edit: Components.MixedPropertiesEdit,
          new: Components.MixedPropertiesEdit,
        },
      },
      jsonDocument: {
        type: 'mixed',
        components: {
          show: Components.JsonDocument,
        },
      },
    },
    actions: {
      show: {
        layout: [
          [
            { flexDirection: 'row', flex: true },
            [
              ['key', { width: 1 / 2 }],
              ['_id', { width: 1 / 2 }],
            ],
          ],
          [
            { flexDirection: 'row', flex: true },
            [
              ['createdAt', { width: 1 / 2 }],
              ['updatedAt', { width: 1 / 2 }],
            ],
          ],
          [categoryStyle, [['description', { width: 1 }]]],
          [categoryStyle, [['value', { width: 1 }]]],
          [['@H3', { children: 'JSON' }], ['jsonDocument']],
        ],
      },
      edit: {
        layout: [
          [
            { flexDirection: 'row', flex: true },
            [
              ['key', { width: 1 / 2 }],
              ['description', { width: 1 / 2 }],
            ],
          ],
          [categoryStyle, [['value', { width: 1 }]]],
        ],
        before: async (request, context) => {
          if (request.method !== 'post') {
            return request;
          }
          // check type of request.payload.value and request.fields.value
          const parsedValue = parseValue(request.payload.value);
          request.payload.value = parsedValue;
          request.fields.value = parsedValue;
          return request;
        },
        after: afterSettingChange,
      },
      new: {
        layout: [
          [
            { flexDirection: 'row', flex: true },
            [
              ['key', { width: 1 / 2 }],
              ['description', { width: 1 / 2 }],
            ],
          ],
          [categoryStyle, [['value', { width: 1 }]]],
        ],
        before: async (request, context) => {
          if (request.method !== 'post') {
            return request;
          }
          // check type of request.payload.value and request.fields.value
          const parsedValue = parseValue(request.payload.value);
          request.payload.value = parsedValue;
          request.fields.value = parsedValue;
          return request;
        },
        after: afterSettingChange,
      },
      delete: {
        after: afterSettingChange,
      },
    },
  },
};

export default SettingResource;
