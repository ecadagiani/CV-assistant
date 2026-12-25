import type { protos } from '@google-cloud/dialogflow';

import { z } from 'zod';

import { RESOURCES_DIR } from '../src/config.ts';
import { readJson } from '../src/utils/files.ts';

export type TrainingPhrase = protos.google.cloud.dialogflow.v2.Intent.ITrainingPhrase;

// a file that lacks a language would leave its intent written in the other one only
const phrases = z.array(z.string()).nonempty();
const intentFileSchema = z.object({ en: phrases, fr: phrases, intentName: z.string().nonempty() });

/** Reads the name and the training phrases of an intent in resources/NLU. */
export function readIntentFile(name: string): z.infer<typeof intentFileSchema> {
  return intentFileSchema.parse(readJson(`${RESOURCES_DIR}/NLU/${name}.json`));
}

/**
 * Writes a phrase as the agent stores it. "Do you speak ${french[language]}?" holds a value of the entity "language", and
 * "${french[language](spoken)}" also names the parameter that receives it.
 */
export function toTrainingPhrase(phrase: string): TrainingPhrase {
  const parts = phrase
    .split(/(\$\{.*?\})/)
    .map((part) => (part.startsWith('${') ? toEntityPart(part) : { text: part }));
  return { parts, type: 'EXAMPLE' };
}

function toEntityPart(part: string) {
  // eslint-disable-next-line security/detect-unsafe-regex -- it reads our own intent files
  const { alias, entity, text } = /^\$\{(?<text>.+)\[(?<entity>.+)\](?:\((?<alias>\w+)\))?\}$/.exec(part)?.groups ?? {};
  if (!text || !entity) throw new Error(`Invalid entity in a training phrase: ${part}`);
  return { alias: alias ?? entity, entityType: `@${entity}`, text, userDefined: true };
}
