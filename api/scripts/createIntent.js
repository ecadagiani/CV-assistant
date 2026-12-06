// Imports the Dialogflow library
import dialogflow from '@google-cloud/dialogflow';

import intent from '#resources/NLU/question.hobbies.json' with { type: 'json' };

// Instantiates the Intent Client
const intentsClient = new dialogflow.IntentsClient();
const agentClient = new dialogflow.AgentsClient();

const projectId = 'resume-assistant-399211';

function parseTrainingPhrase(phrase) {
  // phrase exemple "Change the language to ${french[language]}."
  let result = phrase.split(/(\$\{.*?\})/g);
  result = result.map((part) => {
    if (!part.startsWith('${')) {
      return {
        text: part,
      };
    }
    // "${text[entity](variable)}" (variable is optional)
    // eslint-disable-next-line security/detect-unsafe-regex -- local script, run on our own intent files
    const res = part.match(/\$\{(?<sentence>.*)\[(?<entity>.*)\](\((?<alias>\w*)\))?\}/);
    if (!res.groups.sentence || !res.groups.entity) {
      throw new Error(`Invalid training phrase: ${phrase}`);
    }

    return {
      alias: res.groups?.alias || res.groups.entity,
      entityType: `@${res.groups.entity}`,
      text: res.groups.sentence,
      userDefined: true,
    };
  });
  return result;
}

async function createIntent() {
  // The path to identify the agent that owns the created intent.
  const agentPath = intentsClient.projectAgentPath(projectId);

  const englishTrainingPhrases = intent.en.map((trainingPhrase) => ({
    parts: parseTrainingPhrase(trainingPhrase),
    type: 'EXAMPLE',
  }));

  const frenchTrainingPhrases = intent.fr.map((trainingPhrase) => ({
    parts: parseTrainingPhrase(trainingPhrase),
    type: 'EXAMPLE',
  }));

  console.info(`Start create intent: ${intent.intentName}`);

  const [createdIntent] = await intentsClient.createIntent({
    intent: {
      displayName: intent.intentName,
      trainingPhrases: englishTrainingPhrases,
    },
    languageCode: 'en',
    parent: agentPath,
  });
  console.info(`Intent ${createdIntent.name} created, with english training phrases`);

  const [updatedIntent] = await intentsClient.updateIntent({
    intent: {
      ...createdIntent,
      trainingPhrases: frenchTrainingPhrases,
    },
    languageCode: 'fr',
  });
  console.info(`Intent ${updatedIntent.name} updated, with french training phrases`);

  await agentClient.trainAgent({
    parent: `projects/${projectId}/locations/global`,
  });
  console.info('Start agent training');
}

createIntent();

// const util = require('util');
// console.log(util.inspect(exempleObject, { showHidden: false, depth: null, colors: true }));
