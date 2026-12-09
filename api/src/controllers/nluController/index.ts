import dialogflow from '@google-cloud/dialogflow';
import googleTranslate from '@google-cloud/translate';
import LanguageDetect from 'languagedetect';
import _ from 'lodash';

import { DIALOGFLOW_ENVIRONMENT_ID, DIALOGFLOW_PROJECT_ID } from '../../config/index.ts';
import { logError } from '../../utils/logger/index.ts';
import { withTimeout } from '../../utils/promise/index.ts';
import { limitStringByDelimitor } from '../../utils/string/index.ts';
import { getSetting } from '../settingController/index.ts';

const dialogflowSessionsClient = new dialogflow.SessionsClient();
const lngDetector = new LanguageDetect();
lngDetector.setLanguageType('iso2');
const translate = new googleTranslate.v2.Translate();

/** A document, of which only the id is read. */
type WithId = {
  _id: { toString: () => string };
};

/**
 * Retrieves the value of nlu entity parameters for a given entity name or list of names.
 * @param parameters - The parameters Dialogflow extracted, as stored in the message.
 * @param entityName - The name(s) of the entity.
 * @returns The value of the entity, or undefined if not found.
 */
export function getEntityValue(
  parameters: null | Record<string, unknown> | undefined,
  entityName: string | string[],
): string | undefined {
  const entityNames = Array.isArray(entityName) ? entityName : [entityName];

  for (const name of entityNames) {
    const entityValue: unknown =
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty string value counts as absent
      _.get(parameters, `${name}.stringValue`, undefined) ||
      _.get(parameters, `${name}.listValue.values[0].stringValue`, undefined);
    // Dialogflow gives `stringValue` as a string
    if (entityValue) return entityValue as string;
  }
  return undefined;
}

/**
 * Asks Dialogflow for the intent of a text.
 * @returns The intent, and the fields of its parameters (null when there are none).
 * @throws When Dialogflow fails, answers after the DIALOGFLOW_TIMEOUT setting, or answers without a result or an intent.
 */
export async function DFdetectIntent(
  conversation: { user: WithId } & WithId,
  language: string | undefined,
  userText: string,
) {
  const DIALOGFLOW_TIMEOUT = await getSetting('DIALOGFLOW_TIMEOUT');
  try {
    const dialogflowSessionPath = dialogflowSessionsClient.projectAgentEnvironmentUserSessionPath(
      DIALOGFLOW_PROJECT_ID ?? '',
      DIALOGFLOW_ENVIRONMENT_ID ?? '',
      conversation.user._id.toString(),
      conversation._id.toString(),
    );
    // The client's own detectIntent starts initialize() without awaiting it, and rethrows its failure (missing
    // credentials, for example) where no caller can catch it, which ends the process. Awaited first, the failure
    // rejects here, and detectIntent is never called with a broken client.
    await withTimeout(dialogflowSessionsClient.initialize(), DIALOGFLOW_TIMEOUT);
    const [response] = await withTimeout(
      dialogflowSessionsClient.detectIntent({
        queryInput: {
          text: {
            languageCode: language ?? null,
            text: userText,
          },
        },
        session: dialogflowSessionPath,
      }),
      DIALOGFLOW_TIMEOUT,
    );
    const { queryResult } = response;
    if (!queryResult) throw new TypeError('Dialogflow answered without a query result');
    const { intent } = queryResult;
    if (!intent) throw new TypeError('Dialogflow answered without an intent');
    return {
      intent,
      parameters: queryResult.parameters?.fields ?? null,
    };
  } catch (err) {
    void logError({ conversationId: conversation._id, userId: conversation.user._id }, 'DFdetectIntent error', err, {
      languageCode: language,
      text: userText,
    });
    throw err;
  }
}

/** The language of a text, as an ISO 639-1 code, when the local detection is sure enough. */
export function detectLanguageLocal(text: string): null | string {
  const [best] = lngDetector.detect(text);
  if (best && best[1] > 0.3) {
    return best[0];
  }
  return null;
}

/** The language of a text according to Google Translate, as an ISO 639-1 code. */
export async function detectLanguageGT(text: string): Promise<null | string> {
  const DETECT_LANGUAGE_MAX_CHAR = await getSetting('DETECT_LANGUAGE_MAX_CHAR');
  // limit text to limit usage of google translate API
  let subText = limitStringByDelimitor(text, DETECT_LANGUAGE_MAX_CHAR, ' ', true);
  subText = subText.substring(0, DETECT_LANGUAGE_MAX_CHAR + 10);
  const [detection] = await translate.detect(subText);

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the types promise a detection, the API gives none for some texts
  return detection?.language || null;
}
