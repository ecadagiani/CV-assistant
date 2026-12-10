// Lists the intents of the Dialogflow agent whose name starts with a prefix, and deletes them with --yes.
//
//   npm run script:delete-intents --workspace api -- smalltalk.          lists them
//   npm run script:delete-intents --workspace api -- smalltalk. --yes    deletes them, then trains the agent
//
// It needs credentials allowed to edit the agent (`gcloud auth application-default login`). A deleted intent cannot
// be restored: export the agent first (Dialogflow console > Settings > Export and Import).
import dialogflow from '@google-cloud/dialogflow';

import { DIALOGFLOW_PROJECT_ID } from './dialogflowProject.ts';

const MIN_PREFIX_LENGTH = 3;
const intentsClient = new dialogflow.IntentsClient();
const agentClient = new dialogflow.AgentsClient();

async function deleteIntents(prefix: string, confirmed: boolean) {
  const agentPath = intentsClient.projectAgentPath(DIALOGFLOW_PROJECT_ID);
  const [intents] = await intentsClient.listIntents({ parent: agentPath });
  const matching = intents.filter(({ displayName }) => displayName?.startsWith(prefix));
  console.info(`${String(matching.length)} of ${String(intents.length)} intents start with "${prefix}":`);
  for (const { displayName } of matching) console.info(`  ${String(displayName)}`);
  if (matching.length === 0) return;
  if (!confirmed) {
    console.info('Nothing deleted: add --yes to delete them.');
    return;
  }

  const [operation] = await intentsClient.batchDeleteIntents({
    intents: matching.flatMap(({ name }) => (name ? [{ name }] : [])),
    parent: agentPath,
  });
  await operation.promise();
  console.info(`${String(matching.length)} intents deleted`);

  await agentClient.trainAgent({ parent: `projects/${DIALOGFLOW_PROJECT_ID}/locations/global` });
  console.info('Start agent training');
}

const args = process.argv.slice(2);
const prefix = args.find((arg) => !arg.startsWith('--'));
if (!prefix) throw new Error('usage: npm run script:delete-intents --workspace api -- <prefix> [--yes]');
// a short prefix, such as "s", would match most of the agent
if (prefix.length < MIN_PREFIX_LENGTH)
  throw new Error(`The prefix "${prefix}" is too broad: give at least ${String(MIN_PREFIX_LENGTH)} characters`);
void deleteIntents(prefix, args.includes('--yes'));
