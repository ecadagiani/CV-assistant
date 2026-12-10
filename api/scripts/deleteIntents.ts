// Lists the intents of the Dialogflow agent whose name starts with a prefix, and deletes them with --yes.
//
//   npm run script:delete-intents --workspace api -- smalltalk.          lists them
//   npm run script:delete-intents --workspace api -- smalltalk. --yes    deletes them, then trains the agent
//
// It needs credentials allowed to edit the agent (`gcloud auth application-default login`). A deleted intent cannot
// be restored: export the agent first (Dialogflow console > Settings > Export and Import).
import dialogflow from '@google-cloud/dialogflow';

const projectId = 'resume-assistant-399211';
const intentsClient = new dialogflow.IntentsClient();
const agentClient = new dialogflow.AgentsClient();

async function deleteIntents(prefix: string, confirmed: boolean) {
  const agentPath = intentsClient.projectAgentPath(projectId);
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

  await agentClient.trainAgent({ parent: `projects/${projectId}/locations/global` });
  console.info('Start agent training');
}

const args = process.argv.slice(2);
const prefix = args.find((arg) => !arg.startsWith('--'));
if (!prefix) throw new Error('usage: npm run script:delete-intents --workspace api -- <prefix> [--yes]');
void deleteIntents(prefix, args.includes('--yes'));
