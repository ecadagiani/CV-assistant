// Creates an intent of the Dialogflow agent from its file in resources/NLU, with its English then its French training
// phrases, then trains the agent.
//
//   npm run script:create-intent --workspace api -- question.skills
//
// It needs credentials allowed to edit the agent (`gcloud auth application-default login`). For an intent that the
// agent already has, use script:add-intent-phrases.
import dialogflow from '@google-cloud/dialogflow';

import { DIALOGFLOW_PROJECT_ID } from './dialogflowProject.ts';
import { loadIntentFile, readIntentFileName, toTrainingPhrase } from './intentFile.ts';

const intentsClient = new dialogflow.IntentsClient();
const agentClient = new dialogflow.AgentsClient();

async function createIntent(fileName: string) {
  const { en, fr, intentName } = await loadIntentFile(fileName);
  // The path to identify the agent that owns the created intent.
  const agentPath = intentsClient.projectAgentPath(DIALOGFLOW_PROJECT_ID);

  console.info(`Start create intent: ${intentName}`);

  const [createdIntent] = await intentsClient.createIntent({
    intent: {
      displayName: intentName,
      trainingPhrases: en.map(toTrainingPhrase),
    },
    languageCode: 'en',
    parent: agentPath,
  });
  console.info(`Intent ${String(createdIntent.name)} created, with english training phrases`);

  const [updatedIntent] = await intentsClient.updateIntent({
    intent: {
      ...createdIntent,
      trainingPhrases: fr.map(toTrainingPhrase),
    },
    languageCode: 'fr',
  });
  console.info(`Intent ${String(updatedIntent.name)} updated, with french training phrases`);

  await agentClient.trainAgent({
    parent: `projects/${DIALOGFLOW_PROJECT_ID}/locations/global`,
  });
  console.info('Start agent training');
}

void createIntent(readIntentFileName(process.argv.slice(2), 'script:create-intent'));
