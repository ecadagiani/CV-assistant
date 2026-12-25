/**
 * Creates an intent of the Dialogflow agent from its file in resources/NLU, then trains the agent.
 *
 *   npm run script:create-intent --workspace api -- question.skills
 *
 * It needs credentials that can edit the agent (`gcloud auth application-default login`). For an intent that the agent
 * already has, use script:add-intent-phrases.
 */
import dialogflow from '@google-cloud/dialogflow';
import { parseArgs } from 'node:util';

import { AGENT_PATH, trainAgent } from './dialogflowAgent.ts';
import { readIntentFile, toTrainingPhrase } from './intentFile.ts';

const {
  positionals: [fileName],
} = parseArgs({ allowPositionals: true });
if (!fileName) throw new Error('usage: npm run script:create-intent --workspace api -- <file name without .json>');

const intentsClient = new dialogflow.IntentsClient();
const { en, fr, intentName } = readIntentFile(fileName);

// each language needs a call of its own
const [intent] = await intentsClient.createIntent({
  intent: { displayName: intentName, trainingPhrases: en.map(toTrainingPhrase) },
  languageCode: 'en',
  parent: AGENT_PATH,
});
await intentsClient.updateIntent({
  intent: { ...intent, trainingPhrases: fr.map(toTrainingPhrase) },
  languageCode: 'fr',
});
console.info(`Intent ${intentName} created, with its training phrases in English and in French`);

await trainAgent();
