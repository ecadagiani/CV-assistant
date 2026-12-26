/** What a text means and which language it is written in, according to Dialogflow, Google Translate and a local library. */
import dialogflow from '@google-cloud/dialogflow';
import googleTranslate from '@google-cloud/translate';
import LanguageDetect from 'languagedetect';
import _ from 'lodash';

import { DIALOGFLOW_ENVIRONMENT_ID, DIALOGFLOW_PROJECT_ID } from '../config.ts';
import { withTimeout } from '../utils/promise.ts';
import { cutAfterWord } from '../utils/string.ts';
import { getSetting } from './settingController/index.ts';

const dialogflowClient = new dialogflow.SessionsClient();
const translateClient = new googleTranslate.v2.Translate();
const localDetector = new LanguageDetect();
localDetector.setLanguageType('iso2');

type WithId = { _id: { toString: () => string } };

/** Asks Dialogflow for the intent of a text, and for the parameters it found in it. */
export async function detectDialogflowIntent(
  conversation: { user: WithId } & WithId,
  language: string | undefined,
  text: string,
) {
  const DIALOGFLOW_TIMEOUT = await getSetting('DIALOGFLOW_TIMEOUT');
  const session = dialogflowClient.projectAgentEnvironmentUserSessionPath(
    DIALOGFLOW_PROJECT_ID ?? '',
    DIALOGFLOW_ENVIRONMENT_ID ?? '',
    conversation.user._id.toString(),
    conversation._id.toString(),
  );
  // detectIntent starts initialize() without awaiting it: a failure there, such as missing credentials, would be an
  // unhandled rejection, which ends the process. Awaited first, it rejects here
  await withTimeout(dialogflowClient.initialize(), DIALOGFLOW_TIMEOUT);
  const [{ queryResult }] = await withTimeout(
    dialogflowClient.detectIntent({
      queryInput: { text: { languageCode: language ?? null, text } },
      session,
    }),
    DIALOGFLOW_TIMEOUT,
  );
  if (!queryResult?.intent) throw new Error('Dialogflow answered without an intent');
  return { intent: queryResult.intent, parameters: queryResult.parameters?.fields ?? null };
}

/** The value of a parameter found by Dialogflow, or the first of its values. The parameter can have several names. */
export function getEntityValue(
  parameters: null | Record<string, unknown> | undefined,
  names: string | string[],
): string | undefined {
  const values = _.castArray(names).flatMap((name): unknown[] => [
    _.get(parameters, `${name}.stringValue`),
    _.get(parameters, `${name}.listValue.values[0].stringValue`),
  ]);
  return values.filter((value) => typeof value === 'string').find((value) => value !== '');
}

/** The ISO 639-1 code of a text's language, or null when the local library is not sure enough. */
export function detectLanguageLocally(text: string): null | string {
  const [best] = localDetector.detect(text);
  if (!best) return null;
  const [language, probability] = best;
  return probability > 0.3 ? language : null;
}

/** The ISO 639-1 code of a text's language, read from its first words: Google bills the characters sent. */
export async function detectLanguageWithGoogle(text: string): Promise<null | string> {
  const DETECT_LANGUAGE_MAX_CHAR = await getSetting('DETECT_LANGUAGE_MAX_CHAR');
  const [detection] = await translateClient.detect(cutAfterWord(text, DETECT_LANGUAGE_MAX_CHAR));
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the types promise a detection, the API gives none for some texts
  return detection?.language || null;
}
