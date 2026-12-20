// Creates an intent of the Dialogflow agent from its file in resources/NLU, with its English then its French training
// phrases, then trains the agent.
//
//   npm run script:create-intent --workspace api -- question.skills
//
// It needs credentials allowed to edit the agent (`gcloud auth application-default login`).
import dialogflow from '@google-cloud/dialogflow';

import { DIALOGFLOW_PROJECT_ID } from './dialogflowProject.ts';

type IntentFile = { en: string[]; fr: string[]; intentName: string };

const intentsClient = new dialogflow.IntentsClient();
const agentClient = new dialogflow.AgentsClient();

function parseTrainingPhrase(phrase: string) {
  // phrase exemple "Change the language to ${french[language]}."
  return phrase.split(/(\$\{.*?\})/g).map((part) => {
    if (!part.startsWith('${')) {
      return {
        text: part,
      };
    }
    // "${text[entity](variable)}" (variable is optional)
    // eslint-disable-next-line security/detect-unsafe-regex -- local script, run on our own intent files
    const groups = /\$\{(?<sentence>.*)\[(?<entity>.*)\](\((?<alias>\w*)\))?\}/.exec(part)?.groups;
    if (!groups?.['sentence'] || !groups['entity']) {
      throw new Error(`Invalid training phrase: ${phrase}`);
    }

    return {
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty alias falls back to the entity
      alias: groups['alias'] || groups['entity'],
      entityType: `@${groups['entity']}`,
      text: groups['sentence'],
      userDefined: true,
    };
  });
}

async function createIntent(fileName: string) {
  const { default: intent } = (await import(`#resources/NLU/${fileName}.json`, { with: { type: 'json' } })) as {
    default: Partial<IntentFile>;
  };
  // checked before the first call: a file without French phrases would leave an intent created in English only
  const { en, fr, intentName } = intent;
  if (!intentName || !Array.isArray(en) || !Array.isArray(fr)) {
    throw new TypeError(`resources/NLU/${fileName}.json needs an intentName, and en and fr arrays of phrases`);
  }
  // The path to identify the agent that owns the created intent.
  const agentPath = intentsClient.projectAgentPath(DIALOGFLOW_PROJECT_ID);

  const englishTrainingPhrases = en.map((trainingPhrase) => ({
    parts: parseTrainingPhrase(trainingPhrase),
    type: 'EXAMPLE' as const,
  }));

  const frenchTrainingPhrases = fr.map((trainingPhrase) => ({
    parts: parseTrainingPhrase(trainingPhrase),
    type: 'EXAMPLE' as const,
  }));

  console.info(`Start create intent: ${intentName}`);

  const [createdIntent] = await intentsClient.createIntent({
    intent: {
      displayName: intentName,
      trainingPhrases: englishTrainingPhrases,
    },
    languageCode: 'en',
    parent: agentPath,
  });
  console.info(`Intent ${String(createdIntent.name)} created, with english training phrases`);

  const [updatedIntent] = await intentsClient.updateIntent({
    intent: {
      ...createdIntent,
      trainingPhrases: frenchTrainingPhrases,
    },
    languageCode: 'fr',
  });
  console.info(`Intent ${String(updatedIntent.name)} updated, with french training phrases`);

  await agentClient.trainAgent({
    parent: `projects/${DIALOGFLOW_PROJECT_ID}/locations/global`,
  });
  console.info('Start agent training');
}

const [fileName] = process.argv.slice(2);
if (!fileName || !/^[\w.-]+$/.test(fileName)) {
  throw new Error('usage: npm run script:create-intent --workspace api -- <name of resources/NLU/<name>.json>');
}
void createIntent(fileName);
