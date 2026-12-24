// Adds to an intent of the Dialogflow agent the training phrases of its file in resources/NLU that the agent does not
// have yet, in English and in French. It never removes a phrase: one added in the Dialogflow console stays.
// It leaves the parameters of the intent alone: a phrase with an entity ("${text[entity]}") is sent with its
// annotation, and needs an intent that already has that parameter, which no run has tested.
//
//   npm run script:add-intent-phrases --workspace api -- question.contact_simple          lists the missing phrases
//   npm run script:add-intent-phrases --workspace api -- question.contact_simple --yes    adds them, then trains
//
// It needs credentials allowed to edit the agent (`gcloud auth application-default login`).
import { SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';
import dialogflow from '@google-cloud/dialogflow';

import { DIALOGFLOW_PROJECT_ID } from './dialogflowProject.ts';
import { loadIntentFile, readIntentFileName, toTrainingPhrase } from './intentFile.ts';

const intentsClient = new dialogflow.IntentsClient();
const agentClient = new dialogflow.AgentsClient();

/** The text of a phrase, without its entity annotations: what two phrases are compared on. */
function phraseText(parts: null | readonly { text?: null | string }[] | undefined): string {
  return (parts ?? [])
    .map(({ text }) => text ?? '')
    .join('')
    .trim();
}

async function addIntentPhrases(fileName: string, confirmed: boolean) {
  const file = await loadIntentFile(fileName);
  const agentPath = intentsClient.projectAgentPath(DIALOGFLOW_PROJECT_ID);
  let added = 0;
  let toAdd = 0;

  for (const language of SUPPORTED_LANGUAGES) {
    // the training phrases come back only with the full view, and only in the language asked for
    const [intents] = await intentsClient.listIntents({
      intentView: 'INTENT_VIEW_FULL',
      languageCode: language,
      parent: agentPath,
    });
    const intent = intents.find(({ displayName }) => displayName === file.intentName);
    if (!intent) throw new Error(`The agent has no intent ${file.intentName}: create it with script:create-intent`);

    const existing = intent.trainingPhrases ?? [];
    const known = new Set(existing.map(({ parts }) => phraseText(parts)));
    const missing = file[language].map(toTrainingPhrase).filter(({ parts }) => {
      const text = phraseText(parts);
      if (known.has(text)) return false;
      // a phrase written twice in the file is added once
      known.add(text);
      return true;
    });
    console.info(
      `${file.intentName} (${language}): ${String(existing.length)} phrases in the intent, ${String(missing.length)} to add`,
    );
    for (const { parts } of missing) console.info(`  ${phraseText(parts)}`);
    toAdd += missing.length;

    if (confirmed && missing.length > 0) {
      await intentsClient.updateIntent({
        intent: { ...intent, trainingPhrases: [...existing, ...missing] },
        languageCode: language,
        // only the phrases: the responses, contexts and parameters of the intent stay as they are
        updateMask: { paths: ['training_phrases'] },
      });
      added += missing.length;
    }
  }

  if (!confirmed) {
    if (toAdd > 0) console.info('Nothing added: add --yes to add them.');
    return;
  }
  // trained even when nothing was added: a run that failed after its first update left phrases the agent never learned
  console.info(`${String(added)} phrases added`);
  await agentClient.trainAgent({ parent: `projects/${DIALOGFLOW_PROJECT_ID}/locations/global` });
  console.info('Start agent training');
}

const args = process.argv.slice(2);
void addIntentPhrases(readIntentFileName(args, 'script:add-intent-phrases', ' [--yes]'), args.includes('--yes'));
