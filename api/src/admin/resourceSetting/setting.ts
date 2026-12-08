import type { BoxProps } from '@adminjs/design-system';
import type { ActionRequest, ActionResponse, After, Before, ResourceWithOptions } from 'adminjs';

import { reindexEmbeddings } from '../../controllers/llmController/reindex/index.ts';
import { clearSettingsCache } from '../../controllers/settingController/index.ts';
import SettingModel from '../../models/setting/index.ts';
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

// the embedding settings name the Redis index of the vectors: a change fills the index of the new model
const EMBEDDING_SETTING_KEYS = ['LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE'];

/**
 * After a change of a setting in AdminJS: empties the settings cache, so that the change applies at once, and fills
 * the Redis index of the embedding model when an embedding setting changed.
 */
const afterSettingChange: After<ActionResponse> = (response, request) => {
  if (request.method !== 'post') {
    return response;
  }
  clearSettingsCache();
  // The response of a record action: AdminJS types what it holds besides the notice as any
  const key = (response as { record?: { params?: { key?: unknown } } }).record?.params?.key;
  if (typeof key === 'string' && EMBEDDING_SETTING_KEYS.includes(key)) {
    void logInfo({ withStdOut: true }, 'Embedding setting changed: reindexing the embeddings');
    reindexEmbeddings()
      .then((tokens) => logInfo({ withStdOut: true }, 'Embeddings reindexed', tokens))
      .catch((error: unknown) => logError({ withStdOut: true }, 'Embeddings reindex error:', error));
  }
  return response;
};

/** Reads the value typed in the form as JSON, else as a number or a boolean, else leaves it a string. */
function parseValue(value: string): unknown {
  let parsedValue: unknown = value;
  try {
    parsedValue = JSON.parse(value);
  } catch {
    if (!Number.isNaN(Number(value))) {
      parsedValue = Number(value);
    } else if (value.toLowerCase() === 'true' || value.toLowerCase() === 'false') {
      parsedValue = value.toLowerCase() === 'true';
    }
  }
  return parsedValue;
}

/** Before a setting is saved: gives its value the type it reads as, in the payload and in the form fields. */
const parseSubmittedValue: Before = (request) => {
  if (request.method !== 'post') {
    return request;
  }
  // The form of AdminJS always posts a payload, and express-formidable adds the same fields beside it
  const { fields, payload } = request as {
    fields: Record<string, unknown>;
    payload: Record<string, unknown>;
  } & ActionRequest;
  // the value field of the settings form is a text input
  const parsedValue = parseValue(payload['value'] as string);
  payload['value'] = parsedValue;
  fields['value'] = parsedValue;
  return request;
};

const SettingResource: ResourceWithOptions = {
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
        before: parseSubmittedValue,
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
        before: parseSubmittedValue,
        after: afterSettingChange,
      },
      delete: {
        after: afterSettingChange,
      },
    },
  },
};

export default SettingResource;
