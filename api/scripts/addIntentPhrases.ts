/**
 * Adds to an intent of the Dialogflow agent the training phrases of its file in resources/NLU that the agent lacks. It
 * removes none: the phrases added in the Dialogflow console stay.
 *
 *   npm run script:add-intent-phrases --workspace api -- question.contact_simple          lists them
 *   npm run script:add-intent-phrases --workspace api -- question.contact_simple --yes    adds them, then trains the agent
 *
 * It needs credentials that can edit the agent (`gcloud auth application-default login`). A phrase with an entity needs
 * an intent that already has its parameter, which no run has tested.
 */
import type { Language } from '@cv-assistant/contract/constants.ts';

import { SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';
import dialogflow from '@google-cloud/dialogflow';
import _ from 'lodash';
import { parseArgs } from 'node:util';

import type { TrainingPhrase } from './intentFile.ts';

import { AGENT_PATH, trainAgent } from './dialogflowAgent.ts';
import { readIntentFile, toTrainingPhrase } from './intentFile.ts';

const {
  positionals: [fileName],
  values: { yes: isConfirmed },
} = parseArgs({ allowPositionals: true, options: { yes: { type: 'boolean' } } });
if (!fileName) {
  throw new Error('usage: npm run script:add-intent-phrases --workspace api -- <file name without .json> [--yes]');
}

const intentsClient = new dialogflow.IntentsClient();
const file = readIntentFile(fileName);

for (const language of SUPPORTED_LANGUAGES) {
  const intent = await findIntent(file.intentName, language);
  const known = intent.trainingPhrases ?? [];
  const wanted = _.uniqBy(file[language].map(toTrainingPhrase), getText);
  const missing = _.differenceBy(wanted, known, getText);
  console.info(`${file.intentName} (${language}): ${String(known.length)} phrases, ${String(missing.length)} to add`);
  for (const phrase of missing) console.info(`  ${getText(phrase)}`);

  if (isConfirmed && missing.length > 0) {
    await intentsClient.updateIntent({
      intent: { ...intent, trainingPhrases: [...known, ...missing] },
      languageCode: language,
      // the responses, the contexts and the parameters of the intent stay as they are
      updateMask: { paths: ['training_phrases'] },
    });
  }
}

if (isConfirmed) {
  // even when nothing was missing: a run that failed after its first update left phrases that the agent never learned
  await trainAgent();
} else {
  console.info('Nothing added: add --yes to add the missing phrases.');
}

/** The agent gives the phrases only in the full view, and only those of one language. */
async function findIntent(name: string, languageCode: Language) {
  const [intents] = await intentsClient.listIntents({
    intentView: 'INTENT_VIEW_FULL',
    languageCode,
    parent: AGENT_PATH,
  });
  const intent = intents.find(({ displayName }) => displayName === name);
  if (!intent) throw new Error(`The agent has no intent ${name}: create it with script:create-intent`);
  return intent;
}

function getText({ parts }: TrainingPhrase): string {
  return _.map(parts, 'text').join('').trim();
}
